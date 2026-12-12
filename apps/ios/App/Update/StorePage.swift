import Foundation

/// Where "Update" goes. Until the App Store record exists, builds come from
/// TestFlight, so its app is the way to update; with `TVSAppStoreID` set
/// (Config/*.xcconfig) it is the App Store page.
enum StorePage {
    static var url: URL {
        if let id = Bundle.main.object(forInfoDictionaryKey: "TVSAppStoreID") as? String,
           id.allSatisfy(\.isNumber), !id.isEmpty,
           let store = URL(string: "itms-apps://apps.apple.com/app/id\(id)") {
            return store
        }
        return URL(string: "itms-beta://")!
    }
}
