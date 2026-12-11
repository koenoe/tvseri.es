import Artwork
import AuthenticationServices
import Core
import SwiftUI

/// Web `PopularUnwatched` (`popular/PopularUnwatched.tsx`): `3-col` (`< md`) /
/// `5-col` (`>= md`) poster grid with live `32×32` watchlist circle buttons:
/// the viewer's own watchlist through the shared press (`AppModel.press`), a
/// ghost until the library is known; signed out, a press asks to sign in.
struct ProfileStatsPopularUnwatchedSection: View {
    let items: [ProfileStats.PopularUnwatched]
    let toast: ToastCenter

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    var body: some View {
        let colCount = kitWide ? 5 : 3
        let gap: CGFloat = kitWide ? Spacing.s16 : Spacing.s12
        let columns = Array(repeating: GridItem(.flexible(), spacing: gap, alignment: .top), count: colCount)

        VStack(alignment: .leading, spacing: Spacing.s24) {
            ProfileSectionHead(title: "Popular unwatched")

            LazyVGrid(columns: columns, spacing: gap) {
                ForEach(items) { item in
                    let state = model.listState(.watchlist, seriesID: item.seriesId)
                    let onWatchlist = state.isOn ?? false
                    let route = SeriesRoute(id: item.seriesId, source: "profile-stats-unwatched", color: item.backdropColor)

                    VStack(alignment: .leading, spacing: 10) {
                        ZStack(alignment: .topTrailing) {
                            NavigationLink(value: route) {
                                Picture(item.poster, .poster, radius: 10, title: item.title)
                                    .aspectRatio(2 / 3, contentMode: .fit)
                                    .overlay {
                                        RoundedRectangle(cornerRadius: 10)
                                            .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                                    }
                            }
                            .buttonStyle(TileButton())
                            .seriesZoomSource(route)

                            CircleActionButton(
                                glyph: .bookmark20,
                                activeGlyph: .bookmarkFilled24,
                                isActive: onWatchlist,
                                size: 32,
                                isDisabled: model.isSigningIn || state.isBusy,
                                accessibilityLabel: onWatchlist
                                    ? "Remove \(item.title) from watchlist"
                                    : "Add \(item.title) to watchlist"
                            ) {
                                model.press(.watchlist, seriesID: item.seriesId, toast: toast, signIn: webAuthenticationSession)
                            }
                            .placeholderState(state.isOn == nil)
                            .padding(Spacing.s8)
                        }

                        VStack(alignment: .leading, spacing: 2) {
                            Text(item.title)
                                .kitFont(kitWide ? .tileTitle : .meta, weight: .semibold)
                                .foregroundStyle(.white)
                                .lineLimit(1)

                            if !item.year.isEmpty {
                                Text(item.year)
                                    .kitFont(kitWide ? .meta : .caption)
                                    .monospacedDigit()
                                    .foregroundStyle(.white.opacity(0.6))
                            }
                        }
                    }
                }
            }
        }
    }
}
