import Core
import SwiftUI

/// A card's pill (`AppPill`): its state, in the brand's fill when connected
/// and the danger wash when the member should look; or a fact the state
/// doesn't change ("Manual sync only"), outlined and quiet, its short word
/// where the full one doesn't fit, the full one always said.
struct ConnectionPill: View {
    private enum Look {
        case state(ConnectionCard.Pill, ConnectionCard.Colours.Pill)
        case fact(ConnectionCard.Fact)
    }

    private let look: Look

    init(pill: ConnectionCard.Pill, colours: ConnectionCard.Colours.Pill) {
        look = .state(pill, colours)
    }

    init(fact: ConnectionCard.Fact) {
        look = .fact(fact)
    }

    var body: some View {
        switch look {
        case let .state(pill, colours):
            label(pill.word)
                .foregroundStyle(Self.ink(pill.tone, colours))
                .background(Self.fill(pill.tone, colours), in: .capsule)
                .overlay {
                    switch pill.tone {
                    case .connected: EmptyView()
                    case .unavailable: Capsule().strokeBorder(.white.opacity(0.08), lineWidth: 1)
                    case .warning: Capsule().strokeBorder(Color(.sRGB, red: 1, green: 120 / 255, blue: 120 / 255).opacity(0.25), lineWidth: 1)
                    }
                }
                .contentTransition(.opacity)
        case let .fact(fact):
            ViewThatFits(in: .horizontal) {
                label(fact.word)
                label(fact.short)
            }
            .foregroundStyle(.white.opacity(0.6))
            .overlay { Capsule().strokeBorder(.white.opacity(0.14), lineWidth: 1) }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(verbatim: fact.word))
        }
    }

    private func label(_ word: String) -> some View {
        Text(verbatim: word)
            .kitFont(.caption, weight: .medium)
            .lineLimit(1)
            .padding(.horizontal, 10)
            .frame(height: 24)
    }

    private static func fill(_ tone: ConnectionCard.Pill.Tone, _ colours: ConnectionCard.Colours.Pill) -> Color {
        switch tone {
        case .connected: Color(hex: colours.fill, fallback: .white.opacity(0.1))
        case .unavailable: .white.opacity(0.06)
        case .warning: Color(.sRGB, red: 1, green: 100 / 255, blue: 100 / 255).opacity(0.14)
        }
    }

    private static func ink(_ tone: ConnectionCard.Pill.Tone, _ colours: ConnectionCard.Colours.Pill) -> Color {
        switch tone {
        case .connected: Color(hex: colours.ink, fallback: .white)
        case .unavailable: .white.opacity(0.6)
        case .warning: Color(.danger)
        }
    }
}
