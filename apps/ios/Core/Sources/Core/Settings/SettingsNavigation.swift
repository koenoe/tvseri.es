import Foundation

/// Where the viewer is in Settings, one state for every pose, so a fold
/// keeps it: closed and held tall a section pushes over the list, open wide
/// the list stays and the picked section shows beside it. A section picked
/// open wide is the one pushed after folding.
public struct SettingsNavigation: Equatable, Sendable {
    /// What covers the list, or stands beside it open wide.
    public enum Page: Hashable, Sendable {
        case section(SettingsSection)
        /// An acknowledgement's licence, over Acknowledgements.
        case licence(String)
        /// How it works, over Connected apps.
        case howItWorks
        /// An opened pass's own page, over Connected apps in every pose
        case pass(String)
    }

    public private(set) var pushed: SettingsSection?
    public private(set) var selected: SettingsSection?
    public private(set) var licence: String?
    public private(set) var howItWorks = false
    public private(set) var pass: String?
    /// The card Connected apps opens on, asked from elsewhere (Home's sync
    /// note: the web's `?app=`); the answer's own pick otherwise
    public private(set) var askedApp: String?
    /// Open wide, the list put away for the section's room: open on every
    /// opening of Settings, and only its button moves it
    public private(set) var sidebarHidden = false

    public init() {}

    public mutating func toggleSidebar() {
        sidebarHidden.toggle()
    }

    public mutating func open(_ section: SettingsSection) {
        pushed = section
        selected = section
        licence = nil
        howItWorks = false
        pass = nil
        askedApp = nil
    }

    /// Connected apps with `service`'s card open
    public mutating func openConnectedApp(_ service: String) {
        open(.connectedApps)
        askedApp = service
    }

    public mutating func openLicence(_ name: String) {
        open(.acknowledgements)
        licence = name
    }

    public mutating func openHowItWorks() {
        open(.connectedApps)
        howItWorks = true
    }

    /// `service`'s pass page over Connected apps
    public mutating func openPass(_ service: String) {
        open(.connectedApps)
        pass = service
    }

    public mutating func back() {
        if licence != nil {
            licence = nil
        } else if pass != nil {
            pass = nil
        } else if howItWorks {
            howItWorks = false
        } else {
            pushed = nil
        }
    }

    /// Stacked, what covers the list; `nil` at the list. An opened pass
    /// covers nothing: it stands over Connected apps, which stays under it
    /// (`pass`).
    public func page(split: Bool) -> Page? {
        if let licence { return .licence(licence) }
        if howItWorks { return .howItWorks }
        if split { return selected.map(Page.section) }
        return pushed.map(Page.section)
    }

    /// Open wide, the section beside the list: the picked one while the
    /// viewer can see it, else the first.
    public func shown(in sections: [SettingsSection]) -> SettingsSection? {
        if let selected, sections.contains(selected) { return selected }
        return sections.first
    }

    /// Whether Back goes to a place within Settings, an opened pass aside
    /// (its movement says when): open wide the list never leaves, so only
    /// from a licence or How it works.
    public func goesBack(split: Bool) -> Bool {
        if licence != nil || howItWorks { return true }
        return !split && pushed != nil
    }

    /// A section over the list, with nothing over it.
    public var isOneDeep: Bool { pushed != nil && licence == nil && !howItWorks && pass == nil }
}
