import Core
import SwiftUI

/// The sheet's ‹ › (`StepButton.tsx`, moved from the web's record stub into
/// the bar, trailing, as Close takes the leading corner): two 30 pt glass
/// circles 8 pt apart, never merged into one
/// capsule (DESIGN.md, Sheets), each a 44 pt target. The server names the
/// neighbours, so a step crosses into the next or previous season; each is
/// dimmed and inert only at the series' first and last episode. ← and → on a
/// keyboard step too, as on the web.
struct EpisodeSteps: ToolbarContent {
    let previous: Episode.Ref?
    let next: Episode.Ref?
    let step: (Episode.Ref) -> Void

    var body: some ToolbarContent {
        // One item holding both circles: two items would sit at the bar's own
        // spacing, not the board's 8 pt.
        ToolbarItem(placement: .topBarTrailing) {
            EpisodeStepCircles(previous: previous, next: next, step: step)
        }
        .sharedBackgroundVisibility(.hidden)
    }
}

/// The two 30 pt glass step circles (`‹` `›`), shared by the native sheet
/// toolbar (`EpisodeSteps`) and the Closed Duo `ClosedBottomCard` bar.
struct EpisodeStepCircles: View {
    let previous: Episode.Ref?
    let next: Episode.Ref?
    let step: (Episode.Ref) -> Void

    private static let circleSize: CGFloat = 30
    private static let targetSize: CGFloat = 44

    var body: some View {
        // Zero: the two never blend into one shape.
        GlassEffectContainer(spacing: 0) {
            // The targets overlap so the circles sit 8 apart.
            HStack(spacing: Spacing.s8 - (Self.targetSize - Self.circleSize)) {
                circle(.previousEpisode, systemImage: "chevron.left", to: previous, key: .leftArrow)
                circle(.nextEpisode, systemImage: "chevron.right", to: next, key: .rightArrow)
            }
        }
    }

    /// Drawn as `SheetClose`: the 13 pt semibold symbol on the glass circle.
    private func circle(_ title: LocalizedStringResource, systemImage: String, to target: Episode.Ref?, key: KeyEquivalent) -> some View {
        Button {
            if let target { step(target) }
        } label: {
            Image(systemName: systemImage)
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(.primary)
        }
        .buttonStyle(.glassCircle(Self.circleSize))
        .disabled(target == nil)
        .keyboardShortcut(key, modifiers: [])
        .accessibilityLabel(Text(title))
    }
}
