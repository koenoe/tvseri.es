import Core
import SwiftUI

/// The switches (the board's two `k-seg`s, the web's `BingeControls`): "Each
/// night · where it lands" over the episodes-a-night options, each one's
/// finish day under it in caption white/60, then "Nights" over every night,
/// weeknights, weekends. Native segmented pickers (DESIGN.md: segmented →
/// native); 8 apart, as the board's column. The landing days are the plans'
/// for the nights chosen.
struct BingeControls: View {
    let words: Home.Feature.Binge.Words
    let plans: [Home.Feature.Binge.Plan]
    @Binding var perNight: Int
    @Binding var nights: String

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            caption("\(words.eachNight) \(words.eachNightNote)")
            Picker(selection: $perNight) {
                ForEach(words.perNightOptions, id: \.perNight) { option in
                    Text(verbatim: option.label).tag(option.perNight)
                }
            } label: {
                Text(verbatim: words.eachNight)
            }
            .pickerStyle(.segmented)
            .sensoryFeedback(.selection, trigger: perNight)
            landings
            caption(words.nights)
                .padding(.top, Spacing.s8)
            Picker(selection: $nights) {
                ForEach(words.nightsOptions, id: \.nights) { option in
                    Text(verbatim: option.label).tag(option.nights)
                }
            } label: {
                Text(verbatim: words.nights)
            }
            .pickerStyle(.segmented)
            .sensoryFeedback(.selection, trigger: nights)
        }
    }

    private func caption(_ text: String) -> some View {
        Text(verbatim: text)
            .kitFont(.meta)
            .foregroundStyle(.white.opacity(0.6))
    }

    /// Where each option lands, centred under its segment.
    private var landings: some View {
        HStack(spacing: 0) {
            ForEach(words.perNightOptions, id: \.perNight) { option in
                let landing = plans.first { $0.perNight == option.perNight && $0.nights == nights }?.landing ?? ""
                Text(verbatim: landing)
                    .kitFont(.caption)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
                    .frame(maxWidth: .infinity)
                    .accessibilityLabel(Text(verbatim: "\(option.label), \(landing)"))
            }
        }
    }
}
