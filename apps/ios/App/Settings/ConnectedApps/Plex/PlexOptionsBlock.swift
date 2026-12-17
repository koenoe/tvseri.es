import Core
import SwiftUI

/// Pause scrobbling and Whose plays count (the web's `PlexOptions`),
/// between hairlines, the gold's while live. Each change shows at the tap
/// (`paused`, `onlyMe`: the card's own until the answer lands). "Only …"
/// needs an account a play has named: until then it is off, and the line
/// says why.
struct PlexOptionsBlock: View {
    let options: PlexCard.Options
    let live: Bool
    let brand: Color
    let paused: Bool
    let onlyMe: Bool
    let onPause: (Bool) -> Void
    let onOnlyMe: (Bool) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            Toggle(isOn: Binding(get: { paused }, set: onPause)) {
                words(options.pause.title, options.pause.line)
            }
            .tint(.white.opacity(0.5))
            ViewThatFits(in: .horizontal) {
                HStack(spacing: Spacing.s16) {
                    whoWords
                    who
                }
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    whoWords
                    who
                }
            }
        }
        .padding(.vertical, Spacing.s16)
        .overlay(alignment: .top) { hairline }
        .overlay(alignment: .bottom) { hairline }
    }

    private var hairline: some View {
        Rectangle()
            .fill(live ? brand.opacity(0.18) : .white.opacity(0.07))
            .frame(height: 1)
            .accessibilityHidden(true)
    }

    private var whoWords: some View {
        let choice: PlexCard.Options.Who.Choice = onlyMe ? .me : .all
        return words(options.who.title, options.who.line(choice))
            .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var who: some View {
        // The API refuses an account no play named: until one has, the
        // switch rests on Everyone, off (a segmented picker can't turn off
        // one segment), and the line says why
        return Picker(selection: Binding(get: { onlyMe }, set: onOnlyMe)) {
            Text(verbatim: options.who.me.label).tag(true)
            Text(verbatim: options.who.all).tag(false)
        } label: {
            Text(verbatim: options.who.title)
        }
        .pickerStyle(.segmented)
        .fixedSize()
        .disabled(options.who.me.accountId == nil)
    }

    private func words(_ title: String, _ line: String) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            Text(verbatim: title)
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(.white)
            Text(verbatim: line)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
                .fixedSize(horizontal: false, vertical: true)
                .contentTransition(.opacity)
        }
    }
}
