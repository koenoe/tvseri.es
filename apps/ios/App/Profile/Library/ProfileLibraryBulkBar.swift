import Core
import SwiftUI

/// Web `ActionBar` (`library/_components/ActionBar.tsx`): Liquid Glass floating pill
/// with selected count and the primary white action capsule. No Cancel: the
/// toolbar's Done leaves select mode (audit 10 Dec, item 5).
struct ProfileLibraryBulkBar: View {
    let selectedCount: Int
    let action: ProfileLibrary.BulkAction
    let isApplying: Bool
    var onApply: () -> Void

    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let countText = kitWide
            ? "\(selectedCount) series selected"
            : "\(selectedCount) selected"

        HStack(spacing: Spacing.s12) {
            if selectedCount == 0 && kitWide {
                GlyphIcon(glyph: .info14, size: 14)
                    .foregroundStyle(.white.opacity(0.6))
                    .accessibilityHidden(true)
                Text("Tap posters to select series.")
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white.opacity(0.8))
                    .lineLimit(1)
                Spacer(minLength: 0)
            } else {
                Text(countText)
                    .kitFont(kitWide ? .bodySm : .meta, weight: .semibold)
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .lineLimit(1)

                Spacer(minLength: 0)

                Button(action: onApply) {
                    HStack(spacing: Spacing.s8) {
                        if isApplying {
                            ProgressView()
                                .tint(Color.ink)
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
                .buttonStyle(.primaryCapsule(.sm, leadingIcon: true, fullWidth: false))
                .disabled(isApplying)
            }
        }
        .padding(.leading, Spacing.s20)
        .padding(.trailing, 10)
        .frame(height: kitWide ? 56 : 60)
        .glassEffect(.regular, in: .capsule)
        .shadow(color: .black.opacity(0.45), radius: 20, y: 10)
    }

    private var actionGlyph: Glyph {
        switch action.kind {
        case .favouritesAdd, .favouritesRemove: .heart16
        case .resume, .unstop: .play16
        case .stop: .stop16
        case .watchlistRemove: .bookmark20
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
                    selectedCount: controls.selection.count,
                    action: bulk,
                    isApplying: session.isApplyingBulk
                ) {
                    apply(bulk, on: library)
                }
                .padding(.horizontal, Spacing.page)
                .padding(.bottom, Spacing.s16)
                .recordsSnapshotFrame("library-bulk-bar")
            }
        }
    }

    /// One write, then its toast in the web's words with Undo where the
    /// route can put it back (`ProfileSession.runBulk`).
    private func apply(_ bulk: ProfileLibrary.BulkAction, on library: ProfileLibrary) {
        let ids = Array(controls.selection.ids)
        // Finished's Add to favourites leaves out the hearts already there.
        let alreadyOn: Set<Int> = bulk.kind == .favouritesAdd
            ? Set(library.items.lazy.filter { model.listState(.favorites, seriesID: $0.id, fallback: $0.heart).isOn == true }.map(\.id))
            : []
        Task {
            guard let outcome = await session.runBulk(bulk.kind, seriesIds: ids, alreadyOn: alreadyOn, model: model) else { return }
            // A failed write keeps the selection, to try again.
            if !outcome.isError { controls.isSelecting = false }
            guard let undo = outcome.undo else {
                toast.show(outcome.message, isError: outcome.isError)
                return
            }
            toast.show(outcome.message, isError: false, undoLabel: "Undo") {
                if await !session.undoBulk(undo, model: model) {
                    toast.show(MarkingCopy.errorMessage, isError: true)
                }
            }
        }
    }
}
