import Core
import Foundation

extension ConnectedApps {
    /// The page's skeleton: the real cards on a stand-in answer, three
    /// services not connected.
    static let placeholder: ConnectedApps = {
        let card = ##"{"colours":{"brand":"#ffffff","ground":"#18181a","pill":{"fill":"#ffffff","ink":"#000000"}},"connect":null,"id":"ID","logo":"","name":"Service name","pill":null,"profile":null,"reconnect":null,"state":"none","status":{"at":null,"strong":false,"text":"Not connected"},"steps":[]}"##
        let cards = ["one", "two", "three"].map { card.replacing("\"ID\"", with: "\"\($0)\"") }.joined(separator: ",")
        let json = ##"{"cards":[\##(cards)],"lede":"Your streaming services mark episodes watched here.","more":3,"opens":null,"summary":null,"words":{"disconnect":{"confirm":"","label":"","message":""},"more":"","unreachable":""}}"##
        // A literal of this file's own: it always decodes
        return try! JSONDecoder().decode(ConnectedApps.self, from: Data(json.utf8))
    }()
}
