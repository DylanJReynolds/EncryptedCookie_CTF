Internal notes. Do not include in production builds.

The old system used repeating XOR on small JSON strings.
Key was only 3 characters long so it should definetly be changed before release.

When testing to see if the encryption can be reversed to obtain the key, the data may be in hex.
