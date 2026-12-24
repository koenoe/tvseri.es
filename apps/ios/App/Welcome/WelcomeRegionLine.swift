import Core
import SwiftUI

/// The services card's quiet region line (prototype `.regionLine` +
/// `.tlink`): the flag, "Services in {country} · {origin}" in the server's
/// words, and Change. Where the region came from is the server's word
/// (`region.chosen`), never read from its English.
struct WelcomeRegionLine: View {
    let welcome: Welcome
    let region: SettingsServices.Region
    let onChange: () -> Void

    var body: some View {
        let origin = region.chosen ? welcome.region.fromAccount : welcome.region.fromDevice
        HStack(alignment: .firstTextBaseline, spacing: Spacing.s8) {
            Text(verbatim: CountryFlag.emoji(region.code))
                .font(.system(size: 14))
                .accessibilityHidden(true)
            // wraps, never cut off (the web's `RegionLine`): closed, the
            // country and where it came from take two lines
            Text(verbatim: Welcome.fill(welcome.region.line, ["country": region.inSentence, "origin": origin]))
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
                .fixedSize(horizontal: false, vertical: true)
            Button(action: onChange) {
                Text(verbatim: welcome.region.change)
                    .kitFont(.meta, weight: .medium)
                    .foregroundStyle(.white.opacity(0.8))
                    .underline(true, color: .white.opacity(0.3))
                    // On the label, where a plain button takes its press area from
                    .padding(.vertical, Spacing.s4)
                    .contentShape(Rectangle().inset(by: -Spacing.s12))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(verbatim: Welcome.fill(welcome.region.changeLabel, ["country": region.inSentence])))
            Spacer(minLength: 0)
        }
    }
}
