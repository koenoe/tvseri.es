import Artwork
import Core
import SwiftUI

/// Web `Services` (`services/Services.tsx`): `ProfileLaneCard` adapting between
/// compact 3-column phone rows (`< md`: logo + name/shows + short pill) and
/// 4-column desktop rows (`>= md`: logo + name/topShows + progress bar + full pill).
struct ProfileStatsServicesSection: View {
    let services: ProfileStats.Services

    @Environment(\.kitWide) private var kitWide
    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        ProfileLaneCard(title: "Services", dotColor: .white, count: services.usedCount) {
            VStack(spacing: 0) {
                ForEach(services.used) { service in
                    usedRow(service)
                }
                ForEach(services.unused) { service in
                    unusedRow(service)
                }
            }
        }
    }

    @ViewBuilder
    private func usedRow(_ service: ProfileStats.UsedService) -> some View {
        if kitWide {
            HStack(spacing: 14) {
                serviceMark(url: service.logo, name: service.name, size: 28)

                VStack(alignment: .leading, spacing: 2) {
                    Text(service.name)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                    if !service.topShows.isEmpty {
                        Text(service.topShows.joined(separator: ", "))
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                    }
                }
                .frame(width: 220, alignment: .leading)

                GeometryReader { proxy in
                    // Loading: the track alone, no share.
                    ZStack(alignment: .leading) {
                        Capsule().fill(redaction.drawsStatsGhost ? StatsGhost.fill : .white.opacity(0.06))
                        if !redaction.drawsStatsGhost {
                            Capsule()
                                .fill(.white.opacity(service.statusKind == .notListed ? 0.25 : 0.55))
                                .frame(width: max(4, proxy.size.width * min(1, max(0, service.fraction))))
                                .recordsSnapshotFrame("chart-services-\(service.id)")
                        }
                    }
                }
                .frame(height: 4)

                Text(service.count.formatted())
                    .kitFont(.caption)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(width: 48, alignment: .trailing)

                statusChip(text: service.statusLong, outlined: service.statusKind == .notListed)
                    .frame(width: 156, alignment: .trailing)
            }
            .padding(.horizontal, Spacing.s8)
            .frame(minHeight: 56)
        } else {
            HStack(spacing: Spacing.s12) {
                serviceMark(url: service.logo, name: service.name, size: 26)

                VStack(alignment: .leading, spacing: 2) {
                    Text(service.name)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                    if let subtitle = service.subtitle, !subtitle.isEmpty {
                        Text(subtitle)
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                    } else if !service.topShows.isEmpty {
                        Text(service.topShows.joined(separator: ", "))
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                statusChip(text: service.statusShort, outlined: service.statusKind == .notListed)
            }
            .padding(.vertical, 10)
            .overlay(alignment: .top) {
                Rectangle().fill(.white.opacity(0.06)).frame(height: 1)
            }
        }
    }

    private func unusedRow(_ service: ProfileStats.UnusedService) -> some View {
        HStack(spacing: kitWide ? 14 : Spacing.s12) {
            serviceMark(url: service.logo, name: service.name, size: kitWide ? 28 : 26)
                .opacity(0.55)

            Text(service.name)
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(.white.opacity(0.65))
                .frame(maxWidth: .infinity, alignment: .leading)

            statusChip(text: kitWide ? service.statusLong : service.statusShort, outlined: true)
        }
        .padding(.horizontal, kitWide ? Spacing.s8 : 0)
        .padding(.vertical, 10)
        .overlay(alignment: .top) {
            Rectangle().fill(.white.opacity(0.06)).frame(height: 1)
        }
    }

    private func serviceMark(url: String, name: String, size: CGFloat) -> some View {
        LogoMark(url: url, slot: .icon) {
            ZStack {
                Color.white.opacity(0.08)
                Text(String(name.prefix(1)))
                    .kitFont(.caption, weight: .semibold)
                    .foregroundStyle(.white.opacity(0.7))
            }
        }
        .frame(width: size, height: size)
        .clipShape(.rect(cornerRadius: 6))
    }

    private func statusChip(text: String, outlined: Bool) -> some View {
        Text(text)
            .kitFont(.caption, weight: .medium)
            .foregroundStyle(.white.opacity(outlined ? 0.6 : 0.8))
            .lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
            .padding(.horizontal, Spacing.s8)
            .frame(height: 22)
            .background(outlined ? .clear : .white.opacity(0.08), in: .capsule)
            .overlay {
                if outlined {
                    Capsule().strokeBorder(.white.opacity(0.18), lineWidth: 1)
                }
            }
    }
}
