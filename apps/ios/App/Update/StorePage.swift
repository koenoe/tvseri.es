import Foundation

/// Where "Update" goes: the App Store page (`TVSAppStoreID`, from
/// Config/*.xcconfig), or TestFlight for a build without one.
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
