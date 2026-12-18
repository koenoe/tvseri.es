import Core
import Foundation

extension ConnectedApps {
    /// The page's skeleton: the real cards on a stand-in answer, seven
    /// services and Plex not connected. The first `passes` are connected,
    /// on a ground of no service's: the stack the answer lands on, its last
    /// pass whole, the ones under it their heads alone (a face nobody sees
    /// held the first frames). The title's line and How it works are the answer's own
    /// words, shown at once; the page's tests hold them to the contract.
    @MainActor
    static func placeholder(passes: Int) -> ConnectedApps {
        if let made = made[passes] { return made }
        let page = make(passes: passes)
        made[passes] = page
        return page
    }

    /// Drawn again each time the page is: decoded once
    @MainActor private static var made: [Int: ConnectedApps] = [:]

    private static func make(passes: Int) -> ConnectedApps {
        let colours = ##"{"brand":"#ffffff","ground":"#18181a","glow":null,"lit":0.1,"lit2":0.05,"opened":{"block":{"colour":"#ffffff","fill":0.05,"rim":0.05},"ground":"#0c0c0d","halo":[0,0],"wash":[0,0]},"pill":{"fill":"#ffffff","ink":"#000000"}}"##
        let live = #""lastWatched":{"at":\#(ghostMoment),"code":"S01E01","episode":1,"episodeTitle":"Episode title","heading":"Last watched","poster":null,"season":1,"seriesId":1,"title":"Series title"},"week":{"label":"","marks":[],"title":"Your week"}"#
        let ids = (0..<max(7, passes)).map { "ghost-\($0)" }
        let cards = ids.enumerated().map { index, id in
            let linked = index < passes
            return #"{"colours":\#(colours),"connect":null,"disconnect":null,"fact":null,"id":"\#(id)","logo":"","name":"Service name","note":null,"notThisShow":0,"pill":null,"profile":null,"reconnect":null,"review":0,"scope":null,"signIn":null,"state":"\#(linked ? "on" : "none")","status":{"at":null,"dot":"none","strong":false,"text":"\#(linked ? "Last sync today at 09:41" : "Not connected")"},"steps":[],"surface":"available","sync":null,"syncNow":null,\#(index == passes - 1 ? live : #""lastWatched":null,"week":null"#)}"#
        }.joined(separator: ",")
        let order = ids.prefix(passes).map { "\"\($0)\"" }.joined(separator: ",")
        let plex = #"{"actions":null,"colours":\#(colours),"create":null,"name":"Plex","options":null,"pill":null,"state":"none","status":{"at":null,"dot":"none","strong":false,"text":"Not connected"},"steps":[],"surface":"available","url":null}"#
        let diagram = #"{"nodes":[],"pills":[],"zones":[]}"#
        // Literals of this file's own: the page's tests draw them first
        return try! JSONDecoder().decode(ConnectedApps.self, from: Data(#"{"cards":[\#(cards)],"groups":{"mediaServer":{"note":"Needs Plex Pass","title":"Media server"},"streaming":{"title":"Streaming services"}},"howItWorks":{"across":\#(diagram),"caption":"","down":\#(diagram),"label":"","open":"How it works","repo":{"label":"","url":""},"title":""},"lede":"Your streaming services and media server mark episodes watched here.","opens":null,"plex":\#(plex),"summary":"","summaryAt":null,"wallet":{"front":null,"order":[\#(order)]},"words":{"done":"","more":"More you can connect","unreachable":""}}"#.utf8))
    }

    /// How many services the stack most likely holds: as Streaming
    /// services' rows, read beside this answer, know them; three until then
    static func likelyPasses(_ sync: ServicesSync?) -> Int {
        guard let sync else { return 3 }
        return Set(sync.rows.filter { $0.manage != nil }.map(\.card)).count
    }

    /// Long ago: a ghost's marks are never one of this week's days
    fileprivate static let ghostMoment = #"{"at":946684800000,"prefix":"","style":"day-first"}"#
}

extension ConnectionDetail.Activity {
    /// Marks without a picture, for an opened pass's list until its detail
    /// is in: on the days its card's week tells, so the day headings stand
    /// where they will; five at least, three rows and Show more
    static func placeholder(week: PassWeek?) -> Self {
        let told = (week?.marks ?? []).sorted(by: >)
        let times = told + Array(repeating: told.last ?? 946_684_800_000, count: max(0, 5 - told.count))
        let marks = times.enumerated().map { index, at in
            #"{"at":{"at":\#(at),"prefix":"","style":"day-first"},"code":"S01E01","episodeTitle":"Episode title","key":"\#(index)","poster":null,"seriesId":1,"title":"Series title"}"#
        }.joined(separator: ",")
        return try! JSONDecoder().decode(Self.self, from: Data(#"{"latestCount":\#(times.count),"marks":[\#(marks)],"words":{"earlier":"Earlier","latest":"Latest","showMore":"Show more"}}"#.utf8))
    }
}

extension ConnectionDetail {
    /// What the card already tells of its detail: To review with its count,
    /// the marks before the episode it shows, the titles its
    /// syncs won't match
    static func placeholder(of card: ConnectionCard) -> ConnectionDetail {
        let review = #"{"count":\#(card.review),"groups":[],"nextCursor":null,"order":[],"overflow":null,"title":"To review","words":{"count":"","counts":"","item":"","items":"","markWatched":"","search":{"failed":"","found":"","none":"","placeholder":"","searching":""},"searchManually":"","showMore":"","showNext":"","skip":"","skipAll":""}}"#
        let wrong = #"{"items":[],"lede":"Titles that later syncs won’t match to these series.","title":"Wrong series","words":{"forget":""}}"#
        var detail = try! JSONDecoder().decode(ConnectionDetail.self, from: Data(#"{"activity":null,"latest":null,"notThisShow":\#(card.notThisShow > 0 ? wrong : "null"),"review":\#(card.review > 0 ? review : "null")}"#.utf8))
        // An entry no sync has marked yet has none before it
        if card.lastWatched?.seriesId != nil { detail.activity = .placeholder(week: card.week) }
        return detail
    }
}
