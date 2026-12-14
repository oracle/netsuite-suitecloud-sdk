/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
import * as asn1js from 'asn1js';
import { webcrypto } from 'node:crypto';
import {
	AlgorithmIdentifier, ContentInfo, CryptoEngine, DigestInfo, MacData,
	EncryptedContentInfo, PFX, PKCS8ShroudedKeyBag, PrivateKeyInfo, SecretBag, SafeBag, SafeContents, PBES2Params, PBKDF2Params,
} from 'pkijs';
import { CREDENTIALS } from '../translation/TranslationKeys';
import { translationService } from '../translation/TranslationService';

const SECRET_BAG = '1.2.840.113549.1.12.10.1.5';
const SHROUDED_KEY = '1.2.840.113549.1.12.10.1.2';
const FRIENDLY_NAME = '1.2.840.113549.1.9.20';
const AES = '2.16.840.1.101.3.4.1';
const ALIAS = 'suitecloudcredentialsentry'; // SUN normalizes the Java alias to lowercase.
const cryptoEngine = new CryptoEngine({ name: 'node', crypto: webcrypto as unknown as Crypto });

/** Java-compatible single-secret PKCS#12 container. The empty entry password is intentional for interoperability. */
export async function decryptCredentials(contents: Buffer, passkey: string): Promise<string> {
	const pfx = PFX.fromBER(Uint8Array.from(contents).buffer);
	if (pfx.authSafe.contentType !== ContentInfo.DATA || !pfx.macData ||
		!Number.isSafeInteger(pfx.macData.iterations ?? 1) ||
		(pfx.macData.iterations ?? 1) < 1 || (pfx.macData.iterations ?? 1) > 1_000_000) {
		throw new Error(translationService.getMessage(CREDENTIALS.ERROR.UNSUPPORTED_FORMAT));
	}
	// KeyStore.load uses the provided passkey for the container integrity check.
	await pfx.parseInternalValues({ password: new TextEncoder().encode(passkey).buffer, checkIntegrity: true }, cryptoEngine);
	const authenticatedSafe = pfx.parsedValue!.authenticatedSafe!;
	await authenticatedSafe.parseInternalValues({ safeContents: authenticatedSafe.safeContents.map(() => ({})) }, cryptoEngine);
	const safes = authenticatedSafe.parsedValue!.safeContents;
	const bags: SafeBag[] = safes.flatMap((safe: { value: SafeContents }) => safe.value.safeBags);
	const bag = bags[0];
	const friendlyName = bag?.bagAttributes?.find((attribute) => attribute.type === FRIENDLY_NAME)?.values[0];
	if (safes.length !== 1 || bags.length !== 1 || bag.bagId !== SECRET_BAG ||
		!(bag.bagValue instanceof SecretBag) || bag.bagValue.secretTypeId !== SHROUDED_KEY ||
		!(friendlyName instanceof asn1js.BmpString) || friendlyName.valueBlock.value.toLowerCase() !== ALIAS ||
		!(bag.bagValue.secretValue instanceof asn1js.OctetString)) {
		throw new Error(translationService.getMessage(CREDENTIALS.ERROR.UNSUPPORTED_FORMAT));
	}
	const key = PKCS8ShroudedKeyBag.fromBER(bag.bagValue.secretValue.getValue());
	if (key.encryptionAlgorithm.algorithmId !== '1.2.840.113549.1.5.13') {
		throw new Error(translationService.getMessage(CREDENTIALS.ERROR.UNSUPPORTED_FORMAT));
	}
	const pbe = new PBES2Params({ schema: key.encryptionAlgorithm.algorithmParams });
	const kdf = new PBKDF2Params({ schema: pbe.keyDerivationFunc.algorithmParams });
	if (pbe.keyDerivationFunc.algorithmId !== '1.2.840.113549.1.5.12' ||
		!Number.isSafeInteger(kdf.iterationCount) || kdf.iterationCount < 1 || kdf.iterationCount > 1_000_000) {
		throw new Error(translationService.getMessage(CREDENTIALS.ERROR.UNSUPPORTED_FORMAT));
	}
	// Java opens suiteCloudCredentialsEntry with an empty password, independent of the store passkey.
	const decrypted = await cryptoEngine.decryptEncryptedContentInfo({
		password: new ArrayBuffer(0),
		encryptedContentInfo: new EncryptedContentInfo({
			contentType: ContentInfo.DATA,
			contentEncryptionAlgorithm: key.encryptionAlgorithm,
			encryptedContent: key.encryptedData,
		}),
	});
	const secret = PrivateKeyInfo.fromBER(decrypted);
	if (secret.privateKeyAlgorithm.algorithmId !== AES) {
		throw new Error(translationService.getMessage(CREDENTIALS.ERROR.UNSUPPORTED_FORMAT));
	}
	return Buffer.from(Buffer.from(secret.privateKey.getValue()).toString('ascii'), 'base64').toString('utf8');
}

/** Replaces only the container MAC. The authenticated safe and its credential entry stay intact. */
export async function replaceCredentialsMac(contents: Buffer, passkey: string): Promise<Buffer> {
	const pfx = PFX.fromBER(Uint8Array.from(contents).buffer);
	const data = pfx.authSafe.content;
	if (pfx.authSafe.contentType !== ContentInfo.DATA || !(data instanceof asn1js.OctetString)) {
		throw new Error(translationService.getMessage(CREDENTIALS.ERROR.UNSUPPORTED_FORMAT));
	}

	const hashAlgorithm = 'SHA-256';
	const iterations = 10_000;
	const salt = webcrypto.getRandomValues(new Uint8Array(20));
	const digest = await cryptoEngine.stampDataWithPassword({
		password: new TextEncoder().encode(passkey).buffer,
		hashAlgorithm,
		salt: salt.buffer,
		iterationCount: iterations,
		contentToStamp: data.getValue(),
	});
	pfx.macData = new MacData({
		mac: new DigestInfo({
			digestAlgorithm: new AlgorithmIdentifier({ algorithmId: cryptoEngine.getOIDByAlgorithm({ name: hashAlgorithm }, true) }),
			digest: new asn1js.OctetString({ valueHex: digest }),
		}),
		macSalt: new asn1js.OctetString({ valueHex: salt.buffer }),
		iterations,
	});
	return Buffer.from(pfx.toSchema().toBER(false));
}
