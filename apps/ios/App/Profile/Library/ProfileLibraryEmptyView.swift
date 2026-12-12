import Core
import SwiftUI

/// Web `ShelfEmpty` (`library/_components/ShelfEmpty.tsx`): the calm card,
/// then the shelf's own first step (`ProfileLibrarySuggestions`).
struct ProfileLibraryEmptyView: View {
    let empty: ProfileLibrary.EmptyState?
    let hasActiveFilter: Bool
    /// Your Up next, for an empty Watching's pick hero.
    var upNext: ProfileOverview.UpNext?
    let toast: ToastCenter
    var onResetFilters: () -> Void

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        // A shelf's first step sits the web's 40 under its card; the card
        // alone keeps the page as it was.
        VStack(alignment: .leading, spacing: Spacing.s40) {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                HStack(spacing: 10) {
                    GlyphIcon(glyph: .library18, size: 18)
                        .foregroundStyle(.white.opacity(0.7))
                        .accessibilityHidden(true)

                    Text(empty?.title ?? "Nothing on this shelf")
                        .kitFont(.title3)
                        .foregroundStyle(.white)
                }

                if let bodyText = empty.map(ProfileLibrarySuggestions.sub(for:)), !bodyText.isEmpty {
                    Text(bodyText)
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.65))
                }

                if hasActiveFilter {
                    Button("Clear filters", action: onResetFilters)
                        .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
                        .padding(.top, Spacing.s4)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(Spacing.s20)
            .background(.black.opacity(0.22), in: shape)

            if let empty, !hasActiveFilter {
                ProfileLibrarySuggestions(empty: empty, upNext: upNext, toast: toast)
            }
        }
    }
}
