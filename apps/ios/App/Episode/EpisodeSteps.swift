import Core
import SwiftUI

/// The sheet's ‹ › (`StepButton.tsx`, moved from the web's record stub into
/// the bar, trailing, as Close takes the leading corner): two 44 pt glass
/// circles (matching `SheetClose` and the system Back button) 8 pt apart, never
/// merged into one capsule. ← and → on a keyboard step too, as on the web.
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

/// The two 44 pt glass step circles (`‹` `›`), shared by the native sheet
/// toolbar (`EpisodeSteps`) and the Closed / Open Wide Episode modal bar.
struct EpisodeStepCircles: View {
    let previous: Episode.Ref?
    let next: Episode.Ref?
    let step: (Episode.Ref) -> Void

    private static let circleSize: CGFloat = SheetClose.diameter

    var body: some View {
        // Zero: the two never blend into one shape.
        GlassEffectContainer(spacing: 0) {
            HStack(spacing: Spacing.s8) {
                circle(.previousEpisode, systemImage: "chevron.left", to: previous, key: .leftArrow)
                circle(.nextEpisode, systemImage: "chevron.right", to: next, key: .rightArrow)
            }
        }
    }

    /// Drawn identically to `SheetClose`: 16 pt semibold symbol on a 44 pt glass circle.
    private func circle(_ title: LocalizedStringResource, systemImage: String, to target: Episode.Ref?, key: KeyEquivalent) -> some View {
        Button {
            if let target { step(target) }
        } label: {
            Image(systemName: systemImage)
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(.primary)
        }
        .buttonStyle(.glassCircle(Self.circleSize))
        .disabled(target == nil)
        .keyboardShortcut(key, modifiers: [])
        .accessibilityLabel(Text(title))
    }
}
