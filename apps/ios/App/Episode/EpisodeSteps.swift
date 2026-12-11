import Core
import SwiftUI

/// The sheet's ‹ › (`StepButton.tsx`, moved from the web's record stub into
/// the bar, trailing, as Close takes the leading corner): one system group,
/// as the Library Calendar's ‹ › (ACTION-AUDIT OV6: one paging control),
/// high priority. ← and → on a keyboard step too, as on the web.
struct EpisodeSteps: ToolbarContent {
    let previous: Episode.Ref?
    let next: Episode.Ref?
    let step: (Episode.Ref) -> Void

    @Environment(\.legibilityWeight) private var legibility

    var body: some ToolbarContent {
        ToolbarItemGroup(placement: .topBarTrailing) {
            button(.previousEpisode, glyph: .chevronLeft16, to: previous, key: .leftArrow)
            button(.nextEpisode, glyph: .chevronRight16, to: next, key: .rightArrow)
        }
        .visibilityPriority(.high)
    }

    private func button(_ title: LocalizedStringResource, glyph: Glyph, to target: Episode.Ref?, key: KeyEquivalent) -> some View {
        Button {
            if let target { step(target) }
        } label: {
            Label(title, glyph: glyph, bold: legibility == .bold)
        }
        .disabled(target == nil)
        .keyboardShortcut(key, modifiers: [])
    }
}

/// The two 44 pt glass step circles (`‹` `›`) of the closed and open-wide
/// Episode card's own bar, where no system toolbar draws.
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
