export const typeDefs = `
  """A public account identity. Password data is never part of this type."""
  type User {
    id: ID!
    email: String!
    createdAt: Float!
    updatedAt: Float!
  }

  type AuthPayload {
    user: User!
  }

  type LogoutPayload {
    success: Boolean!
  }

  type PasswordResetRequestPayload {
    accepted: Boolean!
  }

  type SuccessPayload {
    success: Boolean!
  }

  type Query {
    """The authenticated identity for the HTTP-only session cookie, or null."""
    currentUser: User
  }

  type Mutation {
    """Create an account. The server hashes the supplied password before persistence."""
    signup(email: String!, password: String!): AuthPayload!

    """Authenticate and establish an HTTP-only session cookie."""
    login(email: String!, password: String!): AuthPayload!

    """Invalidate the active session and clear its cookie."""
    logout: LogoutPayload!

    """Always acknowledge a reset request without revealing account existence."""
    requestPasswordReset(email: String!): PasswordResetRequestPayload!

    """Consume a single-use reset token and revoke all existing sessions."""
    resetPassword(token: String!, newPassword: String!): SuccessPayload!

    """Permanently delete the authenticated account after password re-authentication."""
    deleteAccount(password: String!): SuccessPayload!
  }
`;
