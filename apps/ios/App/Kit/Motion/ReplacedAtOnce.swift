import SwiftUI

extension View {
    /// The page `id` names, among pages that take each other's place: the
    /// one before goes at once, whatever animation runs through the change,
    /// and what comes moves in by its own state. One transition can't do
    /// both: with an insertion and `.identity` as its removal, a page whose
    /// keyboard closed in the same update stood through the next one until
    /// the keyboard was down (owner, 28 Dec).
    func replacedAtOnce(id: some Hashable) -> some View {
        transition(.identity)
            .id(id)
            .transition(.identity)
    }
}
