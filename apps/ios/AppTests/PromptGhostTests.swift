@testable import tvseries
import Core
import Foundation
import SwiftUI
import Testing
import UIKit

@MainActor
struct PromptGhostTests {
    @Test func promptGhostHeightsMatchWideAndCompactLayouts() throws {
        #expect(PromptGhost.height(wide: true) == 60)
        #expect(PromptGhost.height(wide: false) == 104)

        let compactVC = UIHostingController(
            rootView: PromptGhost(topPadding: 0, pulse: false)
                .environment(\.kitWide, false)
        )
        compactVC.view.frame = CGRect(x: 0, y: 0, width: 390, height: 200)
        compactVC.view.layoutIfNeeded()
        let compactSize = compactVC.sizeThatFits(in: CGSize(width: 390, height: 400))
        #expect(compactSize.height == 104)

        let wideVC = UIHostingController(
            rootView: PromptGhost(topPadding: 0, pulse: false)
                .environment(\.kitWide, true)
        )
        wideVC.view.frame = CGRect(x: 0, y: 0, width: 730, height: 200)
        wideVC.view.layoutIfNeeded()
        let wideSize = wideVC.sizeThatFits(in: CGSize(width: 730, height: 400))
        #expect(wideSize.height == 60)
    }

    @Test func seenBeforePromptSignedInIgnoresVisitorDismissalAndHidesWhenMeNil() throws {
        let prompt = try JSONDecoder().decode(
            Series.Prompt.self,
            from: Data(##"{"finished":"Finished it all","label":"Seen before","notNow":"Not now","starting":"Just starting","upTo":"I’m up to…","question":"Seen Severance before?"}"##.utf8)
        )
        let model = DemoServices.model(.signedIn)
        let key = "promptDismissed"
        let prior = UserDefaults.standard.string(forKey: key)
        UserDefaults.standard.set("95396", forKey: key)
        defer {
            if let prior { UserDefaults.standard.set(prior, forKey: key) } else { UserDefaults.standard.removeObject(forKey: key) }
        }

        // Signed-in with me == nil renders empty (PromptGhost owns loading reservation).
        let nilMeVC = UIHostingController(
            rootView: SeenBeforePrompt(seriesID: 95396, title: "Severance", prompt: prompt, me: nil)
                .environment(model)
        )
        let nilMeSize = nilMeVC.sizeThatFits(in: CGSize(width: 400, height: 400))
        #expect(nilMeSize.height == 0)

        // Signed-in with askFirstTracking == true renders even when visitorDismissed contains seriesID.
        let seriesMeJSON = Data(#"""
        {"airedCount":47,"allWatched":false,"askFirstTracking":true,"circle":[],"lists":{"favourite":false,"watchlist":false},"neverAskBefore":false,"nextUp":null,"progress":{"aired":100,"airing":false,"facts":[],"label":"0% watched","percent":"0%","runs":[],"share":0},"provider":null,"remote":{"next":{"disabled":false,"episode":null,"estimate":null,"label":"Watched next episode","meta":"","still":""},"snooze":{"disabled":true,"label":"Snooze","latched":false,"meta":"","snoozedUntil":null},"stop":{"disabled":true,"label":"Stopped watching","latched":false,"meta":""},"wait":null},"season":1,"seasons":[],"started":false,"watchedCount":0}
        """#.utf8)
        var me = try JSONDecoder().decode(SeriesMe.self, from: seriesMeJSON)
        me.askFirstTracking = true
        let activeMeVC = UIHostingController(
            rootView: SeenBeforePrompt(seriesID: 95396, title: "Severance", prompt: prompt, me: me)
                .environment(model)
        )
        let activeMeSize = activeMeVC.sizeThatFits(in: CGSize(width: 400, height: 400))
        #expect(activeMeSize.height > 0)
    }
}
