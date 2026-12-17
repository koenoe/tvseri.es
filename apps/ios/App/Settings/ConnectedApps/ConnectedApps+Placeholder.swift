import Core
import Foundation

extension ConnectedApps {
    /// The page's skeleton: the real cards on a stand-in answer, seven
    /// services and Plex not connected, as many as the answer has, so the
    /// page doesn’t jump as it lands.
    static let placeholder: ConnectedApps = {
        let card = ##"{"colours":{"brand":"#ffffff","ground":"#18181a","lit":0.3,"lit2":0.1,"pill":{"fill":"#ffffff","ink":"#000000"}},"connect":null,"disconnect":null,"fact":null,"id":"ID","logo":"","name":"Service name","note":null,"notThisShow":0,"pill":null,"profile":null,"reconnect":null,"review":0,"scope":null,"signIn":null,"state":"none","status":{"at":null,"dot":"none","strong":false,"text":"Not connected"},"steps":[],"surface":"available","sync":null,"syncNow":null}"##
        let cards = ["one", "two", "three", "four", "five", "six", "seven"].map { card.replacing("\"ID\"", with: "\"\($0)\"") }.joined(separator: ",")
        let plex = ##"{"actions":null,"colours":{"brand":"#e5a00d","ground":"#1f2425","lit":0.31,"lit2":0.1,"pill":{"fill":"#e5a00d","ink":"#1d1400"}},"create":null,"name":"Plex","options":null,"pill":null,"state":"none","status":{"at":null,"dot":"none","strong":false,"text":"Not connected"},"steps":[],"surface":"available","url":null}"##
        let json = ##"{"cards":[\##(cards)],"groups":{"mediaServer":{"note":"Needs Plex Pass","title":"Media server"},"streaming":{"title":"Streaming services"}},"howItWorks":{"across":{"nodes":[],"pills":[],"zones":[]},"caption":"","down":{"nodes":[],"pills":[],"zones":[]},"label":"","open":"","repo":{"label":"","url":""},"title":""},"lede":"Your streaming services and media server mark episodes watched here.","opens":null,"plex":\##(plex),"summary":"","summaryAt":null,"wallet":{"front":null,"order":[]},"words":{"done":"","more":"","unreachable":""}}"##
        // A literal of this file's own, kept in step with the answer by the
        // page's tests, which draw it first
        return try! JSONDecoder().decode(ConnectedApps.self, from: Data(json.utf8))
    }()
}
