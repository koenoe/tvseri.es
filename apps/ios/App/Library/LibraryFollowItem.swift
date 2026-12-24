import Core
import SwiftUI

/// The profile page's own action, on the landing's bar only (owner, 10 Dec:
/// a page's bar holds only that page's actions): a member's Follow, never in
/// their identity. Yours has none. Mounted on every page from the first frame
/// and switched with `.hidden()`, never created by an `if`, so a page switch
/// rebuilds no platform item.
struct LibraryFollowItem: ToolbarContent {
    let session: ProfileSession
    let toast: ToastCenter
    /// A member's landing, signed in.
    let isShown: Bool

    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            LibraryFollowButton(session: session, toast: toast)
        }
        .visibilityPriority(.high)
        .tabHidden(!isShown)
    }
}

/// Follow as the viewer stands with the member (the web's `ProfileAction`).
/// It reads their identity itself, so an answer redraws the button alone.
private struct LibraryFollowButton: View {
    let session: ProfileSession
    let toast: ToastCenter

    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        let following = session.identity?.following
        let follows = following == true
        Button {
            Task { await session.pressFollow(model: model, toast: toast) }
        } label: {
            Label(follows ? "Following" : "Follow", glyph: follows ? .userCheck15 : .userPlus15, bold: legibility == .bold)
        }
        // While their profile loads, while a press is out, and when the API
        // couldn't say how the viewer stands with them.
        .disabled(following == nil || session.isTogglingFollow)
        .accessibilityLabel("Follow, unavailable right now", isEnabled: session.identity != nil && following == nil)
    }
}
