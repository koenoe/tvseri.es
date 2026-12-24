import SwiftUI

/// The upright tickets' sizes, from their row's width and the reader's type
/// (the web's `row-tiles-ticket`). Every ticket in a row, its ghost and its
/// failed line take their height from here, so none stands taller.
struct PremiereTicketLayout: Equatable {
    static let gap = Spacing.s12
    static let corner: CGFloat = 12

    let isOpen: Bool
    /// The small ticket's picture; the lead's is as high.
    let poster: CGSize
    let leadWidth: CGFloat
    let foot: CGFloat
    /// The foot's type. Below the accessibility sizes it stops where a whole
    /// date still fits beside the stub, so the ticket keeps its shape; at them
    /// where "MONTHS" is still narrower than a poster.
    let type: DynamicTypeSize
    /// The stub's: a column of 60 holds its words at the default size only.
    let stubType: DynamicTypeSize
    /// At the accessibility sizes the stub lies over the words.
    let stacks: Bool
    /// The lines the foot keeps for the words, and for the date.
    let lines: Int
    /// How high the stub is once it lies over the words.
    private let strip: CGFloat

    /// `row`: from the page margin to the window's edge.
    init(row: CGFloat, pose: Pose, typeSize: DynamicTypeSize) {
        stacks = typeSize.isAccessibilitySize
        type = min(typeSize, stacks ? .accessibility3 : .xLarge)
        stubType = stacks ? type : min(type, .large)
        isOpen = pose != .closed
        let width: CGFloat = isOpen ? 176 : 168
        poster = CGSize(width: width, height: width * 1.5)
        // 16:9, or less where the next ticket wouldn't peek 40 less the gap.
        leadWidth = max(width, min(poster.height * 16 / 9, row - 40))
        lines = type >= .accessibility2 ? 2 : 1
        if stacks {
            let stub = TicketStub.Look.upright
            strip = stub.count.lineBox(wide: false, lineHeight: stub.countLine, typeSize: type)
                + stub.unit.lineBox(wide: false, lineHeight: stub.unitLine, typeSize: type)
                + Spacing.s8 * 2
            let words = KitFont.caption.lineBox(wide: false, typeSize: type) * CGFloat(lines * 2) + Spacing.s2
            foot = (strip + words + Spacing.s12 * 2).rounded(.up)
        } else {
            strip = 0
            foot = isOpen ? 76 : 72
        }
    }

    var height: CGFloat { poster.height + foot }

    func width(lead: Bool) -> CGFloat { lead ? leadWidth : poster.width }

    /// The stub's width beside the words, or its height over them.
    func stub(lead: Bool) -> CGFloat {
        if stacks { return strip }
        return lead ? 78 : 60
    }

    /// The words' room in what the stub leaves them.
    func words(lead: Bool) -> EdgeInsets {
        if stacks {
            let side: CGFloat = lead ? Spacing.s16 : 11
            return EdgeInsets(top: Spacing.s12, leading: side, bottom: Spacing.s12, trailing: side)
        }
        guard lead else { return EdgeInsets(top: 0, leading: 11, bottom: 0, trailing: Spacing.s6) }
        return EdgeInsets(top: 0, leading: Spacing.s16, bottom: 0, trailing: isOpen ? 0 : Spacing.s12)
    }

    func shape(lead: Bool) -> TicketShape {
        TicketShape(stub: stub(lead: lead), foot: foot, tear: stacks ? .horizontal : .vertical)
    }

    /// Half the picture for the lead's logo.
    var logoBox: CGSize {
        CGSize(width: min(leadWidth / 2, 240), height: 72)
    }

    /// A narrower lead has no room for its service beside "Season 12
    /// premiere"; VoiceOver still says it.
    var hasService: Bool { leadWidth > 300 }
}
