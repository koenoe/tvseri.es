import Core
import SwiftUI

/// Web `ActionBar` (`library/_components/ActionBar.tsx`): Liquid Glass floating pill
/// with selected count and the action capsule: white primary for an add or a
/// resume; bordered, destructive and confirmed first for a stop (Kit's one
/// Stop watching confirm, KT2) or a removal. No Cancel: the toolbar's Done
/// leaves select mode (audit 10 Dec, item 5).
struct ProfileLibraryBulkBar: View {
    let selectedIDs: [Int]
    let action: ProfileLibrary.BulkAction
    let isApplying: Bool
    var onApply: () -> Void

    @Environment(\.kitWide) private var kitWide
    @State private var confirmingRemove = false
    @State private var stopRequest: StopWatchingRequest?

    private var selectedCount: Int { selectedIDs.count }

    /// A removal's confirm; nil for a write that adds or brings back, and
    /// for a stop, which asks through `stopWatchingConfirmation`.
    static func removeConfirmTitle(_ kind: ProfileLibrary.BulkActionKind, count: Int) -> String? {
        switch kind {
        case .watchlistRemove: "Remove \(count) from your watchlist?"
        case .favouritesRemove: "Remove \(count) from your favourites?"
        case .stop, .favouritesAdd, .resume, .unstop, .watchlistAdd, .unknown: nil
        }
    }

    var body: some View {
        let countText = kitWide
            ? "\(selectedCount) series selected"
            : "\(selectedCount) selected"

        HStack(spacing: Spacing.s12) {
            if selectedCount == 0 && kitWide {
                IconLine(.info14, size: 14, font: .bodySm, gap: Spacing.s12, iconStyle: AnyShapeStyle(.white.opacity(0.6))) {
                    Text("Tap posters to select series.")
                        .kitFont(.bodySm, weight: .medium)
                        .foregroundStyle(.white.opacity(0.8))
                        .lineLimit(1)
                }
                Spacer(minLength: 0)
            } else {
                Text(countText)
                    .kitFont(kitWide ? .bodySm : .meta, weight: .semibold)
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .lineLimit(1)

                Spacer(minLength: 0)

                applyButton
            }
        }
        .padding(.leading, Spacing.s20)
        .padding(.trailing, 10)
        .frame(height: kitWide ? 56 : 60)
        .glassEffect(.regular, in: .capsule)
        .shadow(color: .black.opacity(0.45), radius: 20, y: 10)
    }

    @ViewBuilder
    private var applyButton: some View {
        if action.kind == .stop {
            destructiveButton { stopRequest = .several(selectedIDs) }
                .stopWatchingConfirmation($stopRequest) { _ in onApply() }
        } else if let title = Self.removeConfirmTitle(action.kind, count: selectedCount) {
            destructiveButton { confirmingRemove = true }
                .confirmationDialog(title, isPresented: $confirmingRemove, titleVisibility: .visible) {
                    Button(action.label, role: .destructive, action: onApply)
                    Button("Cancel", role: .cancel) {}
                }
        } else {
            Button(action: onApply) {
                applyLabel(spinnerTint: Color.ink)
            }
            .buttonStyle(.primaryCapsule(.sm, leadingIcon: true, fullWidth: false))
            .disabled(isApplying)
        }
    }

    /// A stop or a removal: bordered, never the white primary.
    private func destructiveButton(_ ask: @escaping () -> Void) -> some View {
        Button(role: .destructive, action: ask) {
            applyLabel(spinnerTint: .white)
        }
        .buttonStyle(.borderedCapsule(.sm, leadingIcon: true))
        .disabled(isApplying)
    }

    private func applyLabel(spinnerTint: Color) -> some View {
        HStack(spacing: Spacing.s8) {
            if isApplying {
                ProgressView()
                    .tint(spinnerTint)
                    .scaleEffect(0.85)
            } else {
                GlyphIcon(glyph: actionGlyph, size: 16)
                    .accessibilityHidden(true)
            }
            Text(kitWide ? action.label : action.shortLabel)
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
        }
    }

    private var actionGlyph: Glyph {
        switch action.kind {
        case .favouritesAdd, .favouritesRemove: .heart16
        case .resume, .unstop: .play16
        case .stop: .stop16
        case .watchlistAdd, .watchlistRemove: .bookmark20
        case .unknown: .check16
        }
    }
}

extension View {
    /// A shelf's bulk bar while selecting, pinned at the page's foot as the
    /// web's sticky `ActionBar`: put on the page's scroll view, it keeps its
    /// own room and the grid scrolls under it, wherever the grid ends.
    /// `library` is the shelf on screen.
    func libraryBulkBar(
        library: ProfileLibrary?,
        session: ProfileSession,
        controls: ProfileLibraryControls,
        toast: ToastCenter
    ) -> some View {
        modifier(LibraryBulkBarHost(library: library, session: session, controls: controls, toast: toast))
    }
}

private struct LibraryBulkBarHost: ViewModifier {
    let library: ProfileLibrary?
    @Bindable var session: ProfileSession
    @Bindable var controls: ProfileLibraryControls
    let toast: ToastCenter

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide

    func body(content: Content) -> some View {
        content.safeAreaBar(edge: .bottom) {
            if controls.isSelecting, let library, let bulk = library.bulkAction,
               !controls.selection.isEmpty || kitWide {
                ProfileLibraryBulkBar(
                    selectedIDs: Array(controls.selection.ids),
                    action: bulk,
                    isApplying: session.isApplyingBulk
                ) {
                    apply(bulk, on: library)
                }
                // The toast is hosted above the page, out of this bar's safe
                // area: it's told where the bar starts, to rise above it.
                .onGeometryChange(for: CGFloat.self) { $0.frame(in: .global).minY } action: { toast.pinnedBarTop = $0 }
                .onDisappear { toast.pinnedBarTop = nil }
                .padding(.horizontal, Spacing.page)
                .padding(.bottom, Spacing.s16)
                .recordsSnapshotFrame("library-bulk-bar")
            }
        }
    }

    /// One write, then its toast in the web's words: Undo when it changed
    /// every series, Try again for the ones a partial write couldn't
    /// (`ProfileSession.runBulk`).
    private func apply(_ bulk: ProfileLibrary.BulkAction, on library: ProfileLibrary) {
        let selected = library.items.filter { controls.selection.contains($0.id) }
        // Finished's Add to favourites leaves out the hearts already there,
        // and takes no dates: a shelf's date is the day it was finished, not
        // a favourite's (the web's `useShelfSelect`).
        let adding = bulk.kind == .favouritesAdd
        let alreadyOn: Set<Int> = adding
            ? Set(selected.filter { model.listState(.favorites, seriesID: $0.id, fallback: $0.heart).isOn == true }.map(\.id))
            : []
        let addedAt = adding ? [:] : Dictionary(selected.map { ($0.id, Int($0.addedAt)) }) { first, _ in first }
        let ids = Array(controls.selection.ids)
        Task {
            await run(BulkWrite(action: bulk.kind, seriesIds: ids, addedAt: addedAt), alreadyOn: alreadyOn)
        }
    }

    private func run(_ write: BulkWrite, alreadyOn: Set<Int> = []) async {
        guard let outcome = await session.runBulk(
            write.action,
            seriesIds: write.seriesIds,
            addedAt: write.addedAt,
            alreadyOn: alreadyOn,
            model: model
        ) else { return }
        // Only a write that changed nothing keeps the selection, to try again
        // from the bar; a partial one hands the rest to the toast's Try again.
        if !outcome.isError || outcome.retry != nil { controls.isSelecting = false }
        toast.showBulk(outcome, session: session, model: model) { await run($0) }
    }
}

extension ToastCenter {
    /// A bulk write's toast, as the web's `bulk.ts`, for the shelves' bar and
    /// Overview's Stop all: Try again after a partial write, Undo after a full
    /// one (`onUndo` first, to bring rows back at once), else what happened.
    func showBulk(
        _ outcome: BulkOutcome,
        session: ProfileSession,
        model: AppModel,
        onUndo: @escaping @MainActor () -> Void = {},
        retry: @escaping @MainActor (BulkWrite) async -> Void
    ) {
        if let write = outcome.retry {
            show(outcome.message, isError: true, undoLabel: "Try again") { await retry(write) }
        } else if let undo = outcome.undo {
            show(outcome.message, isError: false, undoLabel: "Undo") { [weak self] in
                onUndo()
                if await !session.undoBulk(undo, model: model) {
                    self?.show(MarkingCopy.errorMessage, isError: true)
                }
            }
        } else {
            show(outcome.message, isError: outcome.isError)
        }
    }
}
