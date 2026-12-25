export interface PasswordRecoveryMessage {
  email: string;
  token: string;
  expiresAtSeconds: number;
}

export interface PasswordRecoveryDelivery {
  sendPasswordRecovery(message: PasswordRecoveryMessage): Promise<void>;
}

export class DisabledPasswordRecoveryDelivery implements PasswordRecoveryDelivery {
  async sendPasswordRecovery(): Promise<void> {
    // Production delivery is intentionally inactive until a provider is approved.
  }
}
