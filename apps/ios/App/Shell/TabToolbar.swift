import SwiftUI

extension EnvironmentValues {
    /// Whether the tab this view sits in is the one on show (`ShellView`
    /// sets it per tab; true outside the shell).
    @Entry var tabOnShow = true
}

extension View {
    /// The page's toolbar, there only while its tab is on show. A tab the
    /// viewer left keeps its stack and split view alive, and the Duo's
    /// vertical bar took a hidden Library's page actions over Home (owner,
    /// 11 Dec: Your year's Filter and Share, which did nothing there). The
    /// items stay mounted and are switched with `.hidden()`, as every page
    /// switches its own, so a tab switch rebuilds no platform item.
    func tabToolbar<Content: ToolbarContent>(@ToolbarContentBuilder _ content: () -> Content) -> some View {
        toolbar { TabToolbarContent(content: content()) }
    }
}

extension ToolbarContent {
    /// An item's own `.hidden()` switch, off its tab too: the innermost
    /// `.hidden()` wins, so an item that switches itself would otherwise
    /// stay on a tab the viewer left (`tabToolbar`).
    func tabHidden(_ hidden: Bool) -> some ToolbarContent {
        TabHiddenContent(content: self, hidden: hidden)
    }
}

private struct TabHiddenContent<Content: ToolbarContent>: ToolbarContent {
    let content: Content
    let hidden: Bool

    @Environment(\.tabOnShow) private var onShow

    var body: some ToolbarContent {
        content.hidden(hidden || !onShow)
    }
}

private struct TabToolbarContent<Content: ToolbarContent>: ToolbarContent {
    let content: Content

    @Environment(\.tabOnShow) private var onShow

    var body: some ToolbarContent {
        content.hidden(!onShow)
    }
}
