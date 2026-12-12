import Foundation
import ObjectiveC
import Testing

/// The simulator's full software keyboard, for the suites that measure
/// against the real one.
///
/// A simulator's keyboard preferences can carry
/// `AutomaticMinimizationEnabled` (how it got there is unknown; it survives
/// reboots and Simulator.app's Connect Hardware Keyboard being off). With it,
/// UIKit keeps every keyboard minimised: no `keyboardDidShow`,
/// and the keyboard layout guide stays at the window's foot (10 Dec: every
/// keyboard suite red on one device that had it, green on another with the
/// same build, red there too once it was written). A fresh device has it off.
/// The setting is private, so it's turned off through UIKit's own objects,
/// from the test target only.
@MainActor
enum SimulatorKeyboard {
    /// Turns automatic minimisation off. Call it before each raise, as the
    /// device's preference can change between raises.
    static func allowFullHeight() throws {
        // The preference, then the keyboard's own copy of it: with the
        // preference alone, the run's first raise still minimised.
        for (className, shared) in [("TIPreferencesController", "sharedPreferencesController"), ("UIKeyboardImpl", "sharedInstance")] {
            try turnOff(in: try sharedObject(className: className, selector: shared), className: className)
        }
    }

    private static func turnOff(in object: NSObject, className: String) throws {
        let set = NSSelectorFromString("setAutomaticMinimizationEnabled:")
        let get = NSSelectorFromString("automaticMinimizationEnabled")
        guard object.responds(to: set), object.responds(to: get) else {
            throw Failure("\(className) no longer answers \(NSStringFromSelector(set)) on this runtime")
        }
        typealias Getter = @convention(c) (AnyObject, Selector) -> Bool
        typealias Setter = @convention(c) (AnyObject, Selector, Bool) -> Void
        let isOn = { unsafeBitCast(object.method(for: get), to: Getter.self)(object, get) }
        if isOn() {
            unsafeBitCast(object.method(for: set), to: Setter.self)(object, set, false)
        }
        guard !isOn() else { throw Failure("\(className): the simulator's keyboard still minimises automatically") }
    }

    private static func sharedObject(className: String, selector name: String) throws -> NSObject {
        let selector = NSSelectorFromString(name)
        guard let type = NSClassFromString(className), let meta = object_getClass(type),
            class_respondsToSelector(meta, selector)
        else {
            throw Failure("no +[\(className) \(name)] on this runtime")
        }
        typealias Shared = @convention(c) (AnyClass, Selector) -> Unmanaged<NSObject>?
        let shared = unsafeBitCast(method_getImplementation(class_getClassMethod(type, selector)!), to: Shared.self)
        guard let object = shared(type, selector)?.takeUnretainedValue() else {
            throw Failure("+[\(className) \(name)] returned nil")
        }
        return object
    }

    struct Failure: Error, CustomStringConvertible {
        let description: String
        init(_ description: String) { self.description = description }
    }
}
