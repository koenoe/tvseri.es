import Core
import Foundation

extension ProfileSession {
    /// A Follow press (the profile header, a Circle row): every place showing
    /// the member flips at once, and the toast says so with its Undo, which
    /// is the opposite press. A failed write flips back and says so instead.
    func pressFollow(_ username: String, currentlyFollowing: Bool, model: AppModel, toast: ToastCenter) async {
        let handle = username.trimmingCharacters(in: CharacterSet(charactersIn: "@ "))
        guard await toggleFollow(username, currentlyFollowing: currentlyFollowing, model: model) else {
            toast.show(Self.followFailed(follow: !currentlyFollowing, handle: handle), isError: true)
            return
        }
        toast.show(
            currentlyFollowing ? "Unfollowed @\(handle)" : "Following @\(handle)",
            undo: { [self] in
                let undone = await toggleFollow(username, currentlyFollowing: !currentlyFollowing, model: model)
                if !undone {
                    toast.show(Self.followFailed(follow: currentlyFollowing, handle: handle), isError: true)
                }
            }
        )
    }

    /// A follow or unfollow that didn't save, in the web's words
    /// (`FollowButton`): "Couldn’t follow mara. Try again."
    static func followFailed(follow: Bool, handle: String) -> String {
        "Couldn’t \(follow ? "follow" : "unfollow") \(handle). Try again."
    }

    /// The profile header's Follow: this profile's member.
    func pressFollow(model: AppModel, toast: ToastCenter) async {
        guard let current = identity, !current.isOwner else { return }
        await pressFollow(username, currentlyFollowing: current.following ?? false, model: model, toast: toast)
    }
}
