import Core
import SwiftUI

/// A header pill (`AppPill`): 24 tall, caption 500. Connected is filled with
/// the brand's colour; a problem (Needs you, Sync stopped) is the warning's
/// red wash and ring with `danger`; a fact (Manual sync only) is outlined.
struct ConnectionPill: View {
    enum Look {
        case connected, warning, fact
    }

    let text: LocalizedStringResource
    var look: Look
    let brand: ServiceBrand

    init(_ text: LocalizedStringResource, look: Look, brand: ServiceBrand) {
        self.text = text
        self.look = look
        self.brand = brand
    }

    init(_ pill: ConnectionCard.Pill, brand: ServiceBrand) {
        switch pill {
        case .connected:
            self.init(.pillConnected, look: .connected, brand: brand)
        case .needsYou:
            self.init(.pillNeedsYou, look: .warning, brand: brand)
        case .syncStopped, .unknown:
            self.init(.pillSyncStopped, look: .warning, brand: brand)
        }
    }

    private var word: Color {
        switch look {
        case .connected: brand.pillInk
        case .warning: Color(.danger)
        case .fact: .white.opacity(0.6)
        }
    }

    var body: some View {
        let shape = Capsule()
        Text(text)
            .kitFont(.caption, weight: .medium)
            .foregroundStyle(.ghostless(word))
            .lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
            .padding(.horizontal, 10)
            // Tall as the web's; taller at the largest sizes
            .frame(minHeight: 24)
            .background {
                switch look {
                case .connected:
                    shape.fill(.ghostless(brand.pillFill))
                case .warning:
                    // The danger red on its own wash: above 4.5:1 on every card's ground
                    shape.fill(Color(red: 1, green: 100 / 255, blue: 100 / 255).opacity(0.14))
                case .fact:
                    // Outlined, no fill: a filled grey pill beside Open reads as a second button
                    Color.clear
                }
            }
            .overlay {
                switch look {
                case .connected:
                    EmptyView()
                case .warning:
                    shape.strokeBorder(Color(red: 1, green: 120 / 255, blue: 120 / 255).opacity(0.25), lineWidth: 1)
                case .fact:
                    shape.strokeBorder(.white.opacity(0.14), lineWidth: 1)
                }
            }
    }
}
