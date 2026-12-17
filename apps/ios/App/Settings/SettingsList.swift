import Core
import SwiftUI

/// Settings' list: the sections (Profile first, as the account row: no
/// identity header above it; owner, 11 Dec), On tvseri.es, About and
/// Sign out, then the version. Stacked (closed, held tall) a section row
/// pushes and carries a chevron; open wide it is a sidebar whose picked row
/// is marked.
///
/// Equal while its rows, form, mark and data are, as `SettingsPageView`:
/// putting the sidebar away runs the modal's body again, which re-evaluated
/// every row in the column's first frame. Its actions write the shell's
/// navigation or ask for sign-in, and the motion is read here when they run.
struct SettingsList: View, Equatable {
    let rows: SettingsRows
    let split: Bool
    /// Open wide, the section shown beside the list.
    let shown: SettingsSection?
    let data: SettingsData
    let onOpen: (SettingsSection) -> Void
    let onSignIn: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var askingSignOut = false

    nonisolated static func == (lhs: Self, rhs: Self) -> Bool {
        lhs.rows == rhs.rows && lhs.split == rhs.split && lhs.shown == rhs.shown && lhs.data === rhs.data
    }

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.settingsListBody)
        #endif
        VStack(alignment: .leading, spacing: split ? 14 : Spacing.s24) {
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
        return Button { SettingsMotion.move(reduceMotion: reduceMotion) { onOpen(section) } } label: {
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
        case .passkeys:
            return (String(localized: .passkeysLine), false)
        case .services:
            guard let page = data.services else { return (nil, !data.servicesFailed) }
            return (ServicesShelf.line(region: page.region.name, services: page.selected), false)
        case .connectedApps:
            guard let page = data.connectedApps else { return (nil, !data.connectedAppsFailed) }
            // Plex's moment carries the summary in its prefix
            return (page.summaryAt?.line(now: .now) ?? page.summary, false)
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
        case .passkeys: String(localized: .passkeys)
        case .services: String(localized: .streamingServices)
        case .connectedApps: String(localized: .connectedApps)
        case .yourData: String(localized: .yourData)
        case .acknowledgements: String(localized: .acknowledgements)
        }
    }

    var glyph: Glyph {
        switch self {
        case .profile: .userRound18
        // The lock, as the web's Passkeys section.
        case .passkeys: .lock16
        case .services: .tv18
        case .connectedApps: .plug18
        case .yourData: .database18
        case .acknowledgements: .info18
        }
    }
}

extension SettingsWebLink.Kind {
    var glyph: Glyph {
        switch self {
        case .importHistory: .downloadLine18
        case .exportHistory, .unknown: .share18
        }
    }
}
