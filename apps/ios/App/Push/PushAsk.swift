import Core
import SwiftUI

/// "Tell me", the one button that brings up iOS's question, or the check
/// that took its place where it was pressed.
struct PushAskButton: View {
    let ask: PushAsk
    /// The words beside the check, where the row doesn't say them
    var told: LocalizedStringResource?
    let onAsk: () -> Void

    var body: some View {
        if told != nil, ask != .gone {
            // Room for the wider of the two: what stands beside it stays as
            // it is at the press
            ZStack(alignment: .trailing) {
                form(.offered).hidden()
                form(.told).hidden()
                form(ask)
            }
        } else {
            form(ask)
        }
    }

    @ViewBuilder
    private func form(_ ask: PushAsk) -> some View {
        switch ask {
        case .offered:
            Button(action: onAsk) { CapsuleLabel(title: .tellMe, glyph: .bell18, size: .compact) }
                .buttonStyle(BorderedCapsule(size: .compact))
                .fixedSize()
        case .told:
            Group {
                if let told {
                    IconLine(.check16, size: 16, font: .bodySm, gap: Spacing.s8) {
                        Text(told)
                            .kitFont(.bodySm, weight: .medium)
                            .lineLimit(1)
                            .fixedSize()
                    }
                } else {
                    GlyphIcon(glyph: .check16)
                        .accessibilityLabel(Text(.wellTellYou))
                }
            }
            .foregroundStyle(.white)
            .frame(minWidth: 24, minHeight: CapsuleSize.compact.height)
        case .gone:
            EmptyView()
        }
    }
}

/// Where an ask for messages stands. iOS asks once, so after any answer the
/// button is gone everywhere, and only the one that was pressed says so.
enum PushAsk: Equatable {
    case offered
    /// Yes, on the one that was pressed
    case told
    /// Answered elsewhere, or no: nothing asks again
    case gone

    init(_ permission: PushPermission?, asked: Bool) {
        self = switch permission {
        case .unasked: .offered
        case .on: asked ? .told : .gone
        case .denied, nil: .gone
        }
    }
}

/// The ask on a pass: a row of what the member would hear, under the pass
/// it's about, and the button at its end.
struct PushAskRow: View {
    enum About: Equatable {
        case firstSync
        /// The service that may sign the member out
        case signOut(String)

        /// What a pass has to ask: its first sync while that runs or waits,
        /// then the night it stops. Nothing for a service that never syncs
        /// by itself (Disney+), or one that has stopped already
        init?(_ card: ConnectionCard) {
            switch card.state {
            case .wait where card.scope == nil: self = .firstSync
            case .on where card.connect == nil && card.note == nil: self = .signOut(card.name)
            default: return nil
            }
        }
    }

    let about: About
    let ask: PushAsk
    let onAsk: () -> Void

    var body: some View {
        HStack(spacing: Spacing.s12) {
            PassPageRow(title: title, line: line)
            PushAskButton(ask: ask, onAsk: onAsk)
        }
    }

    private var title: String {
        switch about {
        case .firstSync: String(localized: .askFirstSync)
        case let .signOut(service): String(localized: .askSignOut(service))
        }
    }

    private var line: String {
        switch about {
        case .firstSync: String(localized: ask == .told ? .askFirstSyncTold : .askFirstSyncLine)
        case .signOut: String(localized: ask == .told ? .askSignOutTold : .askSignOutLine)
        }
    }
}
