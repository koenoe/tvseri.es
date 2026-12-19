import Core
import SwiftUI

/// Back within Settings, and the bar it stands in. On its own, so a pass
/// opening runs the page's body and not this: the system lays its whole bar
/// out again at any change (20 to 50 ms, 19 Dec), so it changes as the pass
/// lands (`PassSchedule`).
struct SettingsBack: ViewModifier {
    let place: SettingsPlace
    let flight: PassFlightDriver
    let form: SettingsFormActions
    let split: Bool
    /// A section or a licence has a page to go back to
    let isWithin: Bool
    let sidebarShown: Bool
    /// How far a finger from the edge has taken a section off the list
    @Binding var swipe: CGFloat

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        let goesBack = isWithin || flight.hasBar
        content
            .background { SettingsPopLock(flight: flight, form: form, isWithin: isWithin) }
            .gesture(SettingsEdgeSwipe(isOurs: { [flight, form] in form.cancel == nil && (isWithin || flight.isOpenOrMoving) }, onMove: swiped, onEnd: swipeEnded))
            .navigationBarBackButtonHidden(goesBack || form.cancel != nil)
            .tabToolbar { SettingsBar(place: place, flight: flight, form: form, split: split, goesBack: goesBack, sidebarShown: sidebarShown, onBack: back) }
    }

    /// An opened pass moves itself; any other page slides back
    private func back() {
        if flight.target != nil { return flight.turn(to: nil) }
        // Its bar stands until it lands
        guard !flight.hasBar else { return }
        SettingsMotion.move(reduceMotion: reduceMotion) {
            place.navigation.back()
            swipe = 0
        }
    }

    /// A section follows the finger off the list; a pass, or a page over a
    /// section, goes back as it lets go
    private func swiped(_ share: CGFloat) {
        guard !split, !reduceMotion, !flight.isOpenOrMoving, place.navigation.isOneDeep else { return }
        swipe = max(0, share)
    }

    private func swipeEnded(_ goes: Bool) {
        if goes { return back() }
        SettingsMotion.move(reduceMotion: reduceMotion) { swipe = 0 }
    }
}

/// Within Settings the stack's own swipes are off, from a pass's first frame
/// (a view of its own, so that frame runs nothing else), and while a form has
/// changes every swipe is: only Cancel or Save leaves it
private struct SettingsPopLock: View {
    let flight: PassFlightDriver
    let form: SettingsFormActions
    let isWithin: Bool

    var body: some View {
        NavigationPopLock(locked: isWithin || form.cancel != nil || flight.isOpenOrMoving, zooms: false)
    }
}

/// Settings' items in the system's bar, the Duo's vertical one included:
/// Back within Settings (the stack's own leaves it), Cancel in its place and
/// Save while a form has changes, the sidebar's button open wide, and over an
/// opened pass its Sync now and, once it has scrolled away, its name.
struct SettingsBar: ToolbarContent {
    let place: SettingsPlace
    let flight: PassFlightDriver
    let form: SettingsFormActions
    let split: Bool
    let goesBack: Bool
    let sidebarShown: Bool
    let onBack: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some ToolbarContent {
        let overPass = flight.hasBar
        ToolbarItem(placement: .topBarLeading) {
            if let cancel = form.cancel {
                Button(action: cancel) { Label(.cancel, systemImage: "xmark") }
            } else {
                Button(action: onBack) {
                    // Closed and held tall a pass goes down to its place;
                    // open wide it goes back beside the list
                    Label(.back, systemImage: overPass && !split ? "chevron.down" : "chevron.left")
                }
            }
        }
        .tabHidden(!goesBack && form.cancel == nil)
        ToolbarItem(placement: .topBarLeading) {
            SidebarToggleButton(shown: sidebarShown) { place.navigation.toggleSidebar() }
                .labelStyle(.iconOnly)
                // As wide as the system's own beside it
                .buttonStyle(.glassCircle(48))
                .modifier(PassMenuButtonLeaves(flight: flight))
        }
        // Its own glass, to go with the list as a pass opens. The item
        // stays: it alone holds the bar open wide, and the page's safe area
        // with it, so a pass landed 58 points too low and jumped up (owner,
        // 19 Dec)
        .sharedBackgroundVisibility(.hidden)
        .axisBehavior(.horizontalOnly)
        .tabHidden(!split)
        ToolbarItem(placement: .principal) {
            Text(verbatim: flight.bar.name ?? "")
                .kitFont(.body, weight: .semibold, size: 17)
                .foregroundStyle(.white)
                .lineLimit(1)
                // Never an item coming or going as the page scrolls
                .modifier(PassBarNameShows(flight: flight))
                .recordsSnapshotFrame("pass-bar-name")
        }
        // Open wide a pass never scrolls away
        .tabHidden(!overPass || split)
        ToolbarItem(placement: .topBarTrailing) {
            if let sync = flight.bar.sync {
                // One pass taking over from another: still the first one's
                PassSyncNow(sync: sync) { if flight.barIsItsOwn { sync.run() } }
            }
        }
        .tabHidden(!overPass || flight.bar.sync == nil)
        ToolbarItem(placement: .topBarTrailing) { confirm }
            .tabHidden(form.confirm == nil)
    }

    /// Save while the form has changes; once a save lands, "Saved" for a
    /// second, then it leaves (`SettingsFormActions`)
    @ViewBuilder
    private var confirm: some View {
        switch form.confirm {
        case let .save(enabled):
            Button { form.runSave(reduceMotion: reduceMotion) } label: { Label(.saveChanges, systemImage: "checkmark") }
                .disabled(!enabled)
                .recordsSnapshotFrame("settings-save")
        case .saved:
            Label(.saved, systemImage: "checkmark")
                .labelStyle(.titleAndIcon)
                .recordsSnapshotFrame("settings-saved")
        case nil:
            EmptyView()
        }
    }
}

/// The list's button, gone as the list slides out (`PassMenuLeaves`): one
/// fade, never glass drawn anew each frame
private struct PassMenuButtonLeaves: ViewModifier {
    let flight: PassFlightDriver

    func body(content: Content) -> some View {
        let isOpen = flight.target != nil
        content
            .opacity(isOpen ? 0 : 1)
            .animation(.easeOut(duration: 0.16), value: isOpen)
            .allowsHitTesting(!isOpen)
            .accessibilityHidden(isOpen)
    }
}

/// The service's name once its pass has scrolled away
private struct PassBarNameShows: ViewModifier {
    let flight: PassFlightDriver

    func body(content: Content) -> some View {
        content
            .opacity(flight.isPassAway ? 1 : 0)
            .animation(.easeOut(duration: 0.16), value: flight.isPassAway)
            .accessibilityHidden(!flight.isPassAway)
    }
}

/// The bar's Sync now, spinning while a run is under way
private struct PassSyncNow: View {
    let sync: PassBarSync
    let run: () -> Void

    var body: some View {
        Button(action: run) {
            if sync.isRunning {
                ProgressView().controlSize(.small).tint(.white)
            } else {
                Label { Text(verbatim: sync.label) } icon: { GlyphIcon(glyph: .refresh18, size: 18) }
            }
        }
        .disabled(sync.isRunning)
        .accessibilityLabel(Text(verbatim: sync.label))
        .recordsSnapshotFrame("pass-bar-sync")
    }
}
