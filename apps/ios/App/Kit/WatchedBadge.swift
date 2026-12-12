import SwiftUI

/// The glass "Watched" poster badge (`WatchedLabel.tsx`): eye + "Watched" on
/// a frosted dark capsule (`rgb(23 23 23 / 0.55)` over `.ultraThinMaterial`),
/// collapsing to an icon-only circle on small posters (`compact: true`).
struct WatchedBadge: View {
    var compact = false

    var body: some View {
        HStack(spacing: 4) {
            Image(systemName: "eye")
                .font(.system(size: 11, weight: .semibold))
            if !compact {
                Text("Watched")
                    .kitFont(.caption, weight: .medium)
                    .lineLimit(1)
            }
        }
        .foregroundStyle(.white)
        .padding(.horizontal, compact ? 0 : 8)
        .frame(minWidth: 22, minHeight: 22)
        .background {
            Capsule()
                .fill(.ultraThinMaterial)
                .overlay { Capsule().fill(Color.ink.opacity(0.55)) }
        }
        .accessibilityLabel("Watched")
    }
}
