import Artwork
import Core
import SwiftUI

/// Web `WatchesOn.tsx`: `Watches on` label with up to 6 `22×22` provider
/// marks right after it + `+N` count pill, owner `"Not set"`, or visitor
/// empty `22 pt` alignment spacer. A quiet line in the Library menu's
/// details: no trigger (your services are Settings' Streaming services).
struct ProfileWatchesOnRow: View {
    let isOwner: Bool
    let watchesOn: [ProfileProviderIcon]
    let watchesOnExtra: Int

    var body: some View {
        if !watchesOn.isEmpty {
            // Six marks fit the menu's narrowest card (the closed one) beside
            // the label; more give way to "+N", as the web's eight do.
            let cap = watchesOnExtra > 0 || watchesOn.count > 6 ? 5 : 6
            let extra = watchesOnExtra + max(0, watchesOn.count - cap)
            HStack(spacing: Spacing.s12) {
                Text("Watches on")
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)

                HStack(spacing: Spacing.s4) {
                    ForEach(watchesOn.prefix(cap), id: \.name) { provider in
                        LogoMark(url: provider.logo, slot: .icon) {
                            RoundedRectangle(cornerRadius: 5).fill(.white.opacity(0.08))
                        }
                        .frame(width: 22, height: 22)
                        .clipShape(.rect(cornerRadius: 5))
                        .overlay {
                            RoundedRectangle(cornerRadius: 5)
                                .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                        }
                        .accessibilityLabel(provider.name)
                    }
                    if extra > 0 {
                        BadgePill(text: "+\(extra)", variant: .count)
                    }
                }
            }
            .frame(minHeight: 22)
        } else if isOwner {
            HStack(spacing: Spacing.s12) {
                Text("Watches on")
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)

                Text("Not set")
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
            }
            .frame(minHeight: 22)
        } else {
            Color.clear.frame(height: 22)
        }
    }
}
