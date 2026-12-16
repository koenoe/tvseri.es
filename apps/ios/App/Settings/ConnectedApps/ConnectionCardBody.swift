import Core
import SwiftUI

/// An open card's body, in the server's words: not connected, its steps and
/// Connect (the web's `ServiceIdleBody`); linked, the profile it reads and
/// Disconnect; signed out by the service, why first, then Connect again.
struct ConnectionCardBody: View {
    let card: ConnectionCard
    let disconnect: String
    let canConnect: Bool
    let onConnect: () -> Void
    let onDisconnect: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            if let reconnect = card.reconnect {
                Text(verbatim: reconnect)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
            }
            if !card.steps.isEmpty {
                steps
            }
            if let profile = card.profile {
                LabeledContent {
                    Text(verbatim: profile.name)
                        .foregroundStyle(.white)
                } label: {
                    Text(verbatim: profile.title)
                        .foregroundStyle(.white.opacity(0.6))
                }
                .kitFont(.bodySm)
            }
            actions
        }
        .padding(.horizontal, Spacing.s24)
        .padding(.bottom, Spacing.s24)
    }

    private var steps: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            ForEach(Array(card.steps.enumerated()), id: \.offset) { index, step in
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s12) {
                    Text(verbatim: "\(index + 1)")
                        .kitFont(.caption)
                        .monospacedDigit()
                        .foregroundStyle(.white)
                        .frame(width: 24, height: 24)
                        .background(.white.opacity(0.1), in: .circle)
                        .alignmentGuide(.firstTextBaseline) { $0[.bottom] - 7 }
                    Text(verbatim: step)
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.8))
                        .fixedSize(horizontal: false, vertical: true)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }

    @ViewBuilder
    private var actions: some View {
        HStack(spacing: Spacing.s12) {
            if let connect = card.connect {
                Button(action: onConnect) { Text(verbatim: connect) }
                    .buttonStyle(PrimaryCapsule(size: .sm, fullWidth: false))
                    .disabled(!canConnect)
            }
            if card.isLinked {
                Button(role: .destructive, action: onDisconnect) { Text(verbatim: disconnect) }
                    .buttonStyle(BorderedCapsule(size: .sm, leadingIcon: false))
            }
        }
    }
}
