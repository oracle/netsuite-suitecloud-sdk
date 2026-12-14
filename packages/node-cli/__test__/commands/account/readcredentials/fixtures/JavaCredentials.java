/*
 * Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 * Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyStore;
import java.util.Base64;
import javax.crypto.spec.SecretKeySpec;

/** Synthetic fixture implementing the production Java credential container operations. */
public class JavaCredentials {
    private static final String PASSKEY = "SyntheticSuiteCloudPasskey12345678";
    private static final String ALIAS = "suiteCloudCredentialsEntry";

    public static void main(String[] args) throws Exception {
        KeyStore store = KeyStore.getInstance("PKCS12");
        KeyStore.PasswordProtection entryPassword = new KeyStore.PasswordProtection(new char[0]);
        if (args[0].equals("write")) {
            store.load(null, null);
            String content = Files.readString(Path.of(args[2]));
            SecretKeySpec payload = new SecretKeySpec(
                Base64.getEncoder().encode(content.getBytes(StandardCharsets.UTF_8)), "AES");
            store.setEntry(ALIAS, new KeyStore.SecretKeyEntry(payload), entryPassword);
            try (var output = Files.newOutputStream(Path.of(args[1]))) {
                store.store(output, PASSKEY.toCharArray());
            }
        } else {
            try (var input = Files.newInputStream(Path.of(args[1]))) {
                String passkey = args.length > 2 ? args[2] : PASSKEY;
                store.load(input, passkey.toCharArray());
            }
            var entry = (KeyStore.SecretKeyEntry) store.getEntry(ALIAS, entryPassword);
            System.out.println(new String(Base64.getDecoder().decode(entry.getSecretKey().getEncoded()), StandardCharsets.UTF_8));
        }
    }
}
