import Core
import Foundation

extension ProfileSession {
    /// A Follow press (the profile header, a Circle row): every place showing
    /// the member flips at once, and the toast says so with its Undo, which
    /// is the opposite press. A failed write flips back and says so instead.
    func pressFollow(_ username: String, currentlyFollowing: Bool, model: AppModel, toast: ToastCenter) async {
        guard await toggleFollow(username, currentlyFollowing: currentlyFollowing, model: model) else {
            toast.show("Couldn’t update follow.", isError: true)
            return
        }
        let handle = username.trimmingCharacters(in: CharacterSet(charactersIn: "@ "))
        toast.show(
            currentlyFollowing ? "Unfollowed @\(handle)" : "Following @\(handle)",
            undo: { [self] in
                let undone = await toggleFollow(username, currentlyFollowing: !currentlyFollowing, model: model)
                if !undone {
                    toast.show("Couldn’t update follow.", isError: true)
                }
            }
        )
    }

    /// The profile header's Follow: this profile's member.
    func pressFollow(model: AppModel, toast: ToastCenter) async {
        guard let current = identity, !current.isOwner else { return }
        await pressFollow(username, currentlyFollowing: current.following ?? false, model: model, toast: toast)
    }
}
