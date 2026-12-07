import AuthenticationServices
import Core
import SwiftUI

/// The hero's glass circles beside the ★: watched (eye), favourite (heart)
/// and watchlist (bookmark), at the web's sizes (`ActionButtons`):
/// closed and held tall 40 pt circles 8 apart with 20 pt glyphs; open wide
/// 48 pt circles 12 apart with 24 pt glyphs. Signed out each opens sign-in;
/// signed in each reflects live state (`me`) and triggers real marking/list
/// mutations with haptics.
struct HeroCircles: View {
    var seriesTitle: String = ""
    var me: SeriesMe? = nil
    var onMarkWholeSeries: ((ScopeMarkWhen) -> Void)? = nil
    var onUnmarkWholeSeries: (() -> Void)? = nil
    var onToggleFavourite: (() -> Void)? = nil
    var onToggleWatchlist: (() -> Void)? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.kitWide) private var wide
    @State private var confirmWholeSeries = false
    @State private var confirmUnmarkAll = false
    @State private var pickingDate = false
    @State private var watchedDate = Date.now

    var body: some View {
        let gap = wide ? Spacing.s12 : Spacing.s8
        let signedIn = model.phase == .signedIn
        let allWatched = signedIn && (me?.allWatched == true)
        let favourite = signedIn && (me?.lists.favourite == true)
        let watchlist = signedIn && (me?.lists.watchlist == true)

        GlassEffectContainer(spacing: gap) {
            HStack(spacing: gap) {
                circle(
                    .markWholeSeries,
                    glyph: .eye24,
                    tint: allWatched ? .cyan : .white.opacity(0.75)
                ) {
                    if !signedIn {
                        Task { await model.signIn(with: webAuthenticationSession) }
                    } else if allWatched {
                        confirmUnmarkAll = true
                    } else {
                        confirmWholeSeries = true
                    }
                }
                .sensoryFeedback(.success, trigger: allWatched)

                circle(
                    .favourite,
                    glyph: favourite ? .heartFilled24 : .heart24,
                    tint: favourite ? .pinkLight : .white.opacity(0.75)
                ) {
                    if !signedIn {
                        Task { await model.signIn(with: webAuthenticationSession) }
                    } else {
                        onToggleFavourite?()
                    }
                }
                .sensoryFeedback(.selection, trigger: favourite)

                circle(
                    .watchlist,
                    glyph: watchlist ? .bookmarkFilled24 : .bookmark24,
                    tint: watchlist ? .white : .white.opacity(0.75)
                ) {
                    if !signedIn {
                        Task { await model.signIn(with: webAuthenticationSession) }
                    } else {
                        onToggleWatchlist?()
                    }
                }
                .sensoryFeedback(.selection, trigger: watchlist)
            }
        }
        .disabled(model.isSigningIn)
        .confirmationDialog(
            "Mark all aired episodes of \(seriesTitle) watched?",
            isPresented: $confirmWholeSeries,
            titleVisibility: .visible
        ) {
            Button("Just now") { onMarkWholeSeries?(.now) }
            Button("I don't remember") { onMarkWholeSeries?(.unknown) }
            Button("Pick a date…") { pickingDate = true }
            Button("Cancel", role: .cancel) {}
        }
        .confirmationDialog(
            "Unmark all watched episodes of \(seriesTitle)?",
            isPresented: $confirmUnmarkAll,
            titleVisibility: .visible
        ) {
            Button("Unmark all episodes", role: .destructive) { onUnmarkWholeSeries?() }
            Button("Cancel", role: .cancel) {}
        }
        .sheet(isPresented: $pickingDate) {
            NavigationStack {
                DatePicker(
                    "Watched date",
                    selection: $watchedDate,
                    in: ...Date.now,
                    displayedComponents: [.date]
                )
                .datePickerStyle(.graphical)
                .padding()
                .navigationTitle("When did you watch it?")
                .toolbarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Cancel") { pickingDate = false }
                    }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Mark all watched") {
                            pickingDate = false
                            onMarkWholeSeries?(.date(Int64(watchedDate.timeIntervalSince1970 * 1000)))
                        }
                    }
                }
            }
            .presentationDetents([.medium])
        }
    }

    private func circle(
        _ title: LocalizedStringResource,
        glyph: Glyph,
        tint: Color,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            GlyphIcon(glyph: glyph, fitting: glyph.drawn(at: wide ? 24 : 20))
                .foregroundStyle(tint)
        }
        .buttonStyle(.glassCircle(wide ? 48 : 40, roomy: wide))
        .accessibilityLabel(Text(title))
    }
}
