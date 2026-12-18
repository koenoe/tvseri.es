import Core
import SwiftUI

/// An opened pass's page: the pass the same as in the stack, and its blocks
/// 12 under it, on the stack's own answer, which the stack under it reads
/// and follows. Its detail is its own. Disconnect asks first, and the pass
/// is back at its place before it leaves the stack.
struct OpenedPassPage: View {
    let id: PassFace.ID
    let data: SettingsData
    /// Pressed: back to its place
    let onClose: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.passFlight) private var flight
    /// VoiceOver goes to the opened pass's head as it comes to rest
    @AccessibilityFocusState private var headFocused: Bool
    @State private var linking = ConnectionLinking()
    @State private var disconnecting: ConnectionCard?
    @State private var isDisconnecting = false

    var body: some View {
        // Opened from the stack's answer: there is one
        if let answer = data.connectedApps {
            let content = ConnectionsContent(page: answer)
            page(content, writer(content))
                // Kept, it's there in the first frame, as tall as it will be
                .onAppear(perform: paintDetail)
                .onAppear { if data.scopePicks[id] == nil, let kept = flight?.keep.scope { data.scopePicks[id] = kept } }
                .onChange(of: data.scopePicks[id], initial: true) { _, pick in if let pick { flight?.keep.scope = pick } }
                .task(id: detailVersion(content)) { await loadDetail() }
                .modifier(ConnectionSignInCover(linking: $linking, done: content.done, writer: writer(content)))
                .confirmationDialog(
                    Text(verbatim: disconnecting?.name ?? ""),
                    isPresented: $isDisconnecting,
                    titleVisibility: .visible,
                    presenting: disconnecting
                ) { card in
                    DisconnectChoices(words: card.disconnect) { removes in
                        writer(content).disconnect(card, removeFromServices: removes, leaving: leave)
                    }
                } message: { card in
                    Text(verbatim: card.disconnect?.message ?? "")
                }
        }
    }

    private func writer(_ content: ConnectionsContent) -> ConnectionWriter {
        ConnectionWriter(model: model, data: data, toast: toast, unreachable: content.unreachable, reduceMotion: reduceMotion) { [data, model] in
            await data.loadConnectedApps(model, joining: false)
        }
    }

    @ViewBuilder
    private func page(_ content: ConnectionsContent, _ writer: ConnectionWriter) -> some View {
        let now = Date.now
        if id == PassFace.plex, let plex = content.plex {
            PassOpened(id: id) {
                pass(PassFace(plex: plex, now: now), content, writer, now: now)
                    .onAppear { flight?.say(PassBarContent(name: plex.name)) }
            } blocks: {
                PlexPassBody(plex: plex, detail: data.plexDetail, now: now, writer: writer.plex(leaving: leave), page: true, failed: data.failedDetails.contains(id), onRetry: loadDetail)
                    .environment(\.passBlock, PassLook(plex.colours).opened.block)
            }
        } else if let card = content.cards.first(where: { $0.id == id }) {
            if card.state == .none {
                NotLinkedPage(card: card, data: data, writer: writer, now: now, onConnect: { linking.connect(card) }, onRetry: loadDetail)
            } else {
                PassOpened(id: id) {
                    pass(data.face(card, now: now, linked: linking.linked, opened: true), content, writer, now: now)
                } blocks: {
                    blocks(card, writer, now: now)
                }
                .onChange(of: card.barSync(data, writer), initial: true) { _, sync in
                    flight?.say(PassBarContent(name: card.name, sync: sync))
                }
                // The stack's head counts what's left to review: the card again
                .onDisappear { if data.reviewLeft[id] != nil { Task { await writer.reload() } } }
            }
        }
    }

    private func pass(_ face: PassFace, _ content: ConnectionsContent, _ writer: ConnectionWriter, now: Date) -> some View {
        Pass(face: face, place: .opened, onPress: onClose) {
            PassZoneRoom(id: id) {
                ConnectionZone(id: id, content: content, data: data, writer: writer, linked: linking.linked, now: now) { linking.connect($0) }
            }
        }
        .recordsSnapshotFrame("opened-\(id)")
        .accessibilityFocused($headFocused)
        .modifier(PassStandsIn(id: id))
        .modifier(PassComesToRest(id: id) { headFocused = true })
    }

    private func blocks(_ card: ConnectionCard, _ writer: ConnectionWriter, now: Date) -> some View {
        PassPage(
            card: card,
            detail: data.connectionDetails[card.id],
            failed: data.failedDetails.contains(card.id),
            onRetry: loadDetail,
            now: now,
            pick: data.scopePick(card.id),
            onDisconnect: {
                disconnecting = card
                isDisconnecting = true
            },
            onForget: { item in writer.forget(item, card: card) },
            review: ConnectionReviewWriter(service: card.id, model: model, data: data, toast: toast, unreachable: writer.unreachable)
        )
        .environment(\.passBlock, PassLook(card.colours).opened.block)
    }

    // MARK: Its detail

    /// Read as it opens, and again when its link changes or a run lands
    /// (`detailVersion`), never on every poll
    private func detailVersion(_ content: ConnectionsContent) -> String {
        let version = id == PassFace.plex ? content.plex?.detailVersion : content.cards.first { $0.id == id }?.detailVersion
        return version ?? id
    }

    private func paintDetail() {
        if id == PassFace.plex { data.paintPlexDetail(model) } else { data.paintDetail(model, service: id) }
    }

    /// Asked for at once, laid out once its pass has landed
    private func loadDetail() async {
        if id == PassFace.plex {
            await data.loadPlexDetail(model) { await flight?.rest() }
        } else {
            await data.loadConnectionDetail(model, service: id, joining: false) { await flight?.rest() }
        }
    }

    /// Back at its place. Another opened meanwhile stays open (18 Dec: a
    /// slow disconnect closed it)
    private func leave() async {
        if flight?.target == id { onClose() }
        await flight?.left(id)
    }
}

/// The web's "Also remove from Your services" box, as the dialog's two ways:
/// its default first (ticked when the service signed the member out)
private struct DisconnectChoices: View {
    let words: ConnectionCard.Disconnect?
    let onPick: (_ removeFromServices: Bool) -> Void

    var body: some View {
        if let words {
            ForEach([words.remove.first, !words.remove.first], id: \.self) { removes in
                Button(role: .destructive) { onPick(removes) } label: {
                    Text(verbatim: removes ? words.remove.confirm : words.confirm)
                }
            }
        }
    }
}

/// A service not linked whose syncs remembered titles: its page is Connect
/// and the titles they won't match again (the web's panel)
private struct NotLinkedPage: View {
    let card: ConnectionCard
    let data: SettingsData
    let writer: ConnectionWriter
    let now: Date
    let onConnect: () -> Void
    let onRetry: () async -> Void

    @Environment(\.passFlight) private var flight

    var body: some View {
        PassOpened(id: card.id) {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                // The row it was opened from, standing still
                PassRowLabel(row: PassRow(card: card, now: now) {}, divider: false, chevron: false)
                    .settingsCard()
                if let label = card.connect, card.signIn != nil {
                    Button(action: onConnect) { Text(verbatim: label) }
                        .buttonStyle(PrimaryCapsule(size: .pass, fullWidth: false))
                }
            }
            .onAppear { flight?.say(PassBarContent(name: card.name)) }
        } blocks: {
            let detail = data.connectionDetails[card.id]
            if data.failedDetails.contains(card.id) {
                PassPageFailed(id: card.id, part: ConnectionDetail.placeholder(of: card).notThisShow?.title ?? card.name, onRetry: onRetry)
            } else if let list = (detail ?? .placeholder(of: card)).notThisShow {
                VStack(alignment: .leading, spacing: 0) {
                    PassPageRow(title: list.title, line: list.lede)
                        .accessibilityAddTraits(.isHeader)
                    ConnectionNotThisShow(list: list, now: now) { item in writer.forget(item, card: card) }
                }
                .passGhost(detail == nil)
                .passBlock(card.id, 0, rows: true)
                .transition(.opacity)
            }
        }
        .animation(.snappy(duration: 0.24), value: data.connectionDetails[card.id]?.notThisShow == nil)
    }
}
