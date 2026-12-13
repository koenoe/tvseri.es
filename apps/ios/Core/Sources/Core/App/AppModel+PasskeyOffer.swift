import Foundation

extension AppModel {
    /// Whether to offer a passkey now, quietly, after the sign-in that made
    /// the account: the server's word (`Passkeys.offer`: a new account, its
    /// first day, with none yet), once per account on this device. True
    /// once; the offer then counts as said, shown or declined, and is kept
    /// past a sign-out, so it never asks that account again.
    public func takePasskeyOffer() async -> Bool {
        guard phase == .signedIn, let account = me?.id, !defaults.bool(forKey: Self.passkeyOfferKey(account)) else {
            return false
        }
        guard let list = try? await load(.passkeys), list.offer, me?.id == account else { return false }
        defaults.set(true, forKey: Self.passkeyOfferKey(account))
        return true
    }

    private static func passkeyOfferKey(_ account: String) -> String {
        "passkeyOffered.\(account)"
    }
}
