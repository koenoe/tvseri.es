import AuthenticationServices
import Core
import SwiftUI

/// The hero's glass circles beside the ★: watched (eye), favourite (heart)
/// and watchlist (bookmark), matching web `ActionButtons.tsx` + `CircleButton.tsx`:
/// uniform 48 pt glass circles across Duo poses (matching the 48 pt iOS 27
/// top-left Back circle); 8 apart with 22 pt glyphs closed, 12 apart with 24 pt
/// glyphs open tall & wide. Signed out each opens sign-in; signed in each
/// reflects live state (`me`) with pure white ring + filled glyph when pressed,
/// and triggers immediate optimistic actions with Undo toasts. Until the
/// viewer's state is known they're three flat 48 pt ghosts (the web's
/// `ghostCircle`), never stateless buttons.
struct HeroCircles: View {
    var seriesTitle: String = ""
    /// `Series.hasAired`, as the hero reads it.
    var hasAired: Bool = true
    var me: SeriesMe? = nil
    var loading: Bool = false
    var locked: Bool = false
    /// A whole-series press is writing: the eye takes no second press until it lands.
    var wholeSeriesBusy: Bool = false
    var onToggleWholeSeries: (() -> Void)? = nil
    var onToggleFavourite: (() -> Void)? = nil
    var onToggleWatchlist: (() -> Void)? = nil
    var onEditHistory: (() -> Void)? = nil
    var onMarkWholeUndated: (() -> Void)? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.pose) private var pose
    @State private var watchTapTick = 0
    @State private var favTapTick = 0
    @State private var watchlistTapTick = 0

    var body: some View {
        let gap = pose == .closed ? Spacing.s8 : Spacing.s12
        let glyphSize: CGFloat = pose == .closed ? 22 : 24
        let signedIn = model.phase == .signedIn
        let allWatched = signedIn && (me?.allWatched == true)
        let favourite = signedIn && (me?.lists.favourite == true)
        let watchlist = signedIn && (me?.lists.watchlist == true)

        let isDisabled = locked
        if loading {
            HStack(spacing: gap) {
                ForEach(0..<3, id: \.self) { _ in
                    Ghost(shape: Circle()).frame(width: 48, height: 48)
                }
            }
            .ghostPulse()
            .accessibilityHidden(true)
        } else {
            GlassEffectContainer(spacing: gap) {
                HStack(spacing: gap) {
                    circle(
                        eyeLabel(allWatched: allWatched),
                        systemName: allWatched ? "eye.fill" : "eye",
                        glyphSize: glyphSize,
                        pressed: allWatched,
                        disabled: isDisabled || !hasAired || wholeSeriesBusy
                    ) {
                        if !signedIn {
                            Task { await model.signIn(with: webAuthenticationSession) }
                        } else {
                            watchTapTick += 1
                            onToggleWholeSeries?()
                        }
                    }
                    .sensoryFeedback(.success, trigger: watchTapTick)
                    .modifier(WholeSeriesEyeContextMenu(
                        enabled: signedIn && hasAired && !isDisabled,
                        onMarkUndated: onMarkWholeUndated,
                        onEditHistory: onEditHistory
                    ))

                    circle(
                        listLabel(String(localized: .favourite)),
                        glyph: favourite ? .heartFilled24 : .heart24,
                        glyphSize: glyphSize,
                        pressed: favourite,
                        disabled: isDisabled
                    ) {
                        if !signedIn {
                            Task { await model.signIn(with: webAuthenticationSession) }
                        } else {
                            favTapTick += 1
                            onToggleFavourite?()
                        }
                    }
                    .sensoryFeedback(.selection, trigger: favTapTick)

                    circle(
                        listLabel(String(localized: .watchlist)),
                        glyph: watchlist ? .bookmarkFilled24 : .bookmark24,
                        glyphSize: glyphSize,
                        pressed: watchlist,
                        disabled: isDisabled
                    ) {
                        if !signedIn {
                            Task { await model.signIn(with: webAuthenticationSession) }
                        } else {
                            watchlistTapTick += 1
                            onToggleWatchlist?()
                        }
                    }
                    .sensoryFeedback(.selection, trigger: watchlistTapTick)
                }
            }
            .disabled(model.isSigningIn)
        }
    }

    /// The web's `ActionButtons`: an eye that can't be pressed is named by
    /// why (the progress didn't load, nothing aired yet).
    private func eyeLabel(allWatched: Bool) -> String {
        if locked { return Self.unavailableReason }
        if !hasAired { return "Not aired yet" }
        return allWatched ? "Unmark whole series" : String(localized: .markWholeSeries)
    }

    /// "Favourite: your progress didn’t load" while it can't be pressed.
    private func listLabel(_ name: String) -> String {
        locked ? "\(name): \(Self.unavailableReason.lowercased())" : name
    }

    /// The web's `UNAVAILABLE_REASON`.
    private static let unavailableReason = "Your progress didn’t load"

    private func circle(
        _ title: String,
        glyph: Glyph,
        glyphSize: CGFloat,
        pressed: Bool,
        disabled: Bool = false,
        action: @escaping () -> Void
    ) -> some View {
        let size: CGFloat = 48
        return Button(action: action) {
            GlyphIcon(glyph: glyph, fitting: glyph.drawn(at: glyphSize))
                .foregroundStyle(pressed ? .white : .white.opacity(0.75))
        }
        .buttonStyle(.glassCircle(size, roomy: true))
        .overlay {
            if pressed {
                Circle()
                    .strokeBorder(.white, lineWidth: 2)
                    .frame(width: size, height: size)
                    .allowsHitTesting(false)
            }
        }
        .disabled(disabled)
        .accessibilityLabel(title)
        .accessibilityAddTraits(pressed ? [.isToggle, .isSelected] : .isToggle)
    }

    private func circle(
        _ title: String,
        systemName: String,
        glyphSize: CGFloat,
        pressed: Bool,
        disabled: Bool = false,
        action: @escaping () -> Void
    ) -> some View {
        let size: CGFloat = 48
        return Button(action: action) {
            GlyphIcon(systemName: systemName, fitting: Glyph.eye24.drawn(at: glyphSize))
                .foregroundStyle(pressed ? .white : .white.opacity(0.75))
        }
        .buttonStyle(.glassCircle(size, roomy: true))
        .overlay {
            if pressed {
                Circle()
                    .strokeBorder(.white, lineWidth: 2)
                    .frame(width: size, height: size)
                    .allowsHitTesting(false)
            }
        }
        .disabled(disabled)
        .accessibilityLabel(title)
        .accessibilityAddTraits(pressed ? [.isToggle, .isSelected] : .isToggle)
    }
}

private struct WholeSeriesEyeContextMenu: ViewModifier {
    let enabled: Bool
    let onMarkUndated: (() -> Void)?
    let onEditHistory: (() -> Void)?

    func body(content: Content) -> some View {
        if enabled, onMarkUndated != nil || onEditHistory != nil {
            content.contextMenu {
                if let onMarkUndated {
                    // One line at the default size: the when is the second.
                    Button(action: onMarkUndated) {
                        Label("Mark whole series", systemImage: "eye.circle")
                        Text(verbatim: "I don’t remember when")
                    }
                }
                if let onEditHistory {
                    Button("Edit watch history", systemImage: "clock.arrow.circlepath", action: onEditHistory)
                }
            }
        } else {
            content
        }
    }
}
