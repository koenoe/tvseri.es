import Core
import SwiftUI

/// Settings' list: who is signed in, the sections, On tvseri.es, About and
/// Sign out, then the version. Stacked (closed, held tall) a section row
/// pushes and carries a chevron; open wide it is a sidebar whose picked row
/// is marked.
struct SettingsList: View {
    let rows: SettingsRows
    let split: Bool
    /// Open wide, the section shown beside the list.
    let shown: SettingsSection?
    let identity: ProfileIdentity?
    let identityFailed: Bool
    let data: SettingsData
    let onOpen: (SettingsSection) -> Void
    let onSignIn: () -> Void

    @Environment(AppModel.self) private var model
    @State private var askingSignOut = false

    var body: some View {
        VStack(alignment: .leading, spacing: split ? 14 : Spacing.s24) {
            if rows.showsMember {
                SettingsHero(
                    handle: model.me?.username,
                    identity: identity,
                    identityFailed: identityFailed,
                    series: data.counts?.series,
                    seriesPending: data.counts == nil && !data.countsFailed,
                    handleFailed: data.meFailed
                )
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .recordsSnapshotFrame("settings-hero")
                    .padding(.horizontal, split ? Spacing.s12 : 0)
                    .padding(.bottom, split ? 6 : 0)
            }

            VStack(alignment: .leading, spacing: 0) {
                group {
                    if rows.showsSignIn {
                        Button(action: onSignIn) {
                            MenuRowLabel(glyph: .userRound18, title: String(localized: .signIn), accessory: split ? .none : .chevron)
                        }
                        .buttonStyle(.menuRow)
                    }
                    ForEach(rows.sections.filter { $0 != .acknowledgements }, id: \.self, content: sectionRow)
                }

                if !rows.webLinks.isEmpty {
                    divider
                    groupTitle(String(localized: .onTvseries))
                    group {
                        ForEach(rows.webLinks, content: webRow)
                    }
                }

                divider
                groupTitle(String(localized: .about))
                group {
                    if let privacy = model.webURL("/privacy") {
                        Link(destination: privacy) {
                            MenuRowLabel(glyph: .shield18, title: String(localized: .privacy), accessory: .external)
                        }
                        .buttonStyle(.menuRow)
                    }
                    if rows.sections.contains(.acknowledgements) {
                        sectionRow(.acknowledgements)
                    }
                }

                if rows.showsSignOut {
                    divider
                    signOutRow
                }
            }
            .recordsSnapshotFrame("settings-rows")
            // The rows' fill runs 12 past the column, so their glyphs line
            // up with the hero.
            .padding(.horizontal, split ? 0 : -Spacing.s12)

            Text(.version(AppVersion.marketing, AppVersion.build))
                .kitFont(.caption)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.6))
                .padding(.horizontal, split ? Spacing.s12 : 0)
                .padding(.top, split ? Spacing.s8 : 0)
        }
    }

    /// Rows in one group sit `MenuRow.spacing` apart.
    private func group(@ViewBuilder _ rows: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: MenuRow.spacing, content: rows)
    }

    @ViewBuilder
    private func webRow(_ link: SettingsWebLink) -> some View {
        if let url = link.url(host: model.callbackHost) {
            Link(destination: url) {
                MenuRowLabel(
                    glyph: link.kind.glyph,
                    title: link.title,
                    subtitle: link.subtitle,
                    subtitleLineLimit: nil,
                    accessory: .external
                )
            }
            .buttonStyle(.menuRow)
        }
    }

    private var signOutRow: some View {
        Button { askingSignOut = true } label: {
            MenuRowLabel(
                glyph: .logOut16,
                title: String(localized: .signOut),
                subtitle: model.me?.email,
                subtitlePending: model.me == nil,
                tone: .quiet
            )
        }
        .buttonStyle(.menuRow)
        .confirmationDialog(Text(.signOutConfirm), isPresented: $askingSignOut, titleVisibility: .visible) {
            Button(role: .destructive) {
                Task { await model.signOut() }
            } label: {
                Text(.signOut)
            }
        }
    }

    private func sectionRow(_ section: SettingsSection) -> some View {
        let subtitle = subtitle(section)
        return Button { onOpen(section) } label: {
            MenuRowLabel(
                glyph: section.glyph,
                title: section.title,
                subtitle: subtitle.text,
                subtitlePending: subtitle.pending,
                accessory: split ? .none : .chevron,
                selected: split && shown == section
            )
        }
        .buttonStyle(.menuRow)
    }

    /// A section row's line: what it holds now, a ghost until that's known.
    private func subtitle(_ section: SettingsSection) -> (text: String?, pending: Bool) {
        switch section {
        case .profile:
            guard let me = model.me else { return (nil, true) }
            let name = me.name.flatMap { $0.isEmpty ? nil : $0 }
            return (name.map { String(localized: .profileLineNamed(me.username, $0)) } ?? String(localized: .profileLine(me.username)), false)
        case .services:
            guard let page = data.services else { return (nil, !data.servicesFailed) }
            return (ServicesShelf.line(region: page.region.name, services: page.selected), false)
        case .yourData:
            return model.me == nil ? (nil, true) : (String(localized: .yourDataLine), false)
        case .acknowledgements:
            return (nil, false)
        }
    }

    private var divider: some View {
        Rectangle()
            .fill(.white.opacity(0.07))
            .frame(height: 1)
            .padding(.vertical, 10)
            .padding(.horizontal, Spacing.s12)
            .accessibilityHidden(true)
    }

    private func groupTitle(_ title: String) -> some View {
        Text(title)
            .kitFont(.overline)
            .foregroundStyle(.white.opacity(0.6))
            .padding(.horizontal, Spacing.s12)
            .padding(.vertical, Spacing.s4)
            .accessibilityAddTraits(.isHeader)
    }
}

extension SettingsSection {
    var title: String {
        switch self {
        case .profile: String(localized: .profile)
        case .services: String(localized: .streamingServices)
        case .yourData: String(localized: .yourData)
        case .acknowledgements: String(localized: .acknowledgements)
        }
    }

    var glyph: Glyph {
        switch self {
        case .profile: .userRound18
        case .services: .tv18
        case .yourData: .database18
        case .acknowledgements: .info18
        }
    }
}

extension SettingsWebLink.Kind {
    var glyph: Glyph {
        switch self {
        case .connectedApps: .plug18
        case .importHistory: .downloadLine18
        case .exportHistory, .unknown: .share18
        }
    }
}
