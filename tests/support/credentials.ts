/**
 * Test credentials.
 *
 * The happy-path account is driven by env vars (TEST_USER / TEST_PASSWORD) so CI
 * can inject secrets; both default to Sauce Demo's public standard account so the
 * suite runs green out of the box with no secrets configured.
 */
export const standardUser = {
  username: process.env.TEST_USER ?? "standard_user",
  password: process.env.TEST_PASSWORD ?? "secret_sauce",
};

// Fixed, well-known Sauce Demo accounts used by the negative flows.
export const lockedOutUser = {
  username: "locked_out_user",
  password: "secret_sauce",
};
