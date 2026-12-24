import Core
import SwiftUI

/// The ticket's foot (the web's `TICKET_FOOT`): the stub with how long until
/// it airs, and what it is and when. At the accessibility sizes the stub
/// lies over the words, torn along its lower edge.
struct PremiereFoot: View {
    let tile: Home.Tile
    let layout: PremiereTicketLayout

    @Environment(\.today) private var today

    var body: some View {
        let stub = layout.stub(lead: tile.lead)
        let arrangement = layout.stacks ? AnyLayout(VStackLayout(spacing: 0)) : AnyLayout(HStackLayout(spacing: 0))
        arrangement {
            TicketStub(countdown: tile.countdown(now: today), kind: .premiere, look: .upright, tear: layout.stacks ? .horizontal : .vertical)
                .frame(width: layout.stacks ? nil : stub, height: layout.stacks ? stub : nil)
                .dynamicTypeSize(layout.stubType)
            VStack(alignment: .leading, spacing: Spacing.s2) {
                words
                when
            }
            // Under a stub they start level with the next ticket's, however
            // many lines each takes.
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: layout.stacks ? .topLeading : .leading)
            .padding(layout.words(lead: tile.lead))
        }
        .frame(height: layout.foot)
        .background(.white.opacity(0.05))
        .dynamicTypeSize(layout.type)
    }

    /// The lead's service ends its line where it fits beside the words.
    @ViewBuilder private var words: some View {
        let label = Text(verbatim: tile.label)
            .kitFont(.caption, weight: .medium)
            .foregroundStyle(.white.opacity(0.8))
        if tile.lead, layout.hasService, let network = tile.network {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 0) {
                    label.fixedSize()
                    Spacer(minLength: 0)
                    PremiereService(network: network, isOpen: layout.isOpen)
                        .padding(.trailing, layout.isOpen ? Spacing.s20 : Spacing.s4)
                }
                label.lineLimit(layout.lines)
            }
        } else {
            label.lineLimit(layout.lines)
        }
    }

    /// The date with its icon, and the lead's genre while there's room.
    /// Larger type gives up the icon before it cuts the date.
    @ViewBuilder private var when: some View {
        let facts = tile.meta.map { MetaItem(text: $0.text, glyph: $0.icon.glyph, size: .small) }
        if tile.lead {
            MetaRow(items: facts, spacing: 14)
        } else if let date = facts.first {
            ViewThatFits(in: .horizontal) {
                date.fixedSize()
                Text(verbatim: date.text)
                    .kitFont(.caption)
                    .monospacedDigit()
                    .foregroundStyle(date.color)
                    .lineLimit(layout.lines)
            }
        }
    }
}
