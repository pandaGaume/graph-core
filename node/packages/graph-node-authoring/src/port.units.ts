import type { IUnitExpectation } from "@cyanmycelium/graph-runtime";

/**
 * The units a node type declares: on its ports, next to the ports, when it registers, and on its properties, in
 * `@editable` and `@viewable`.
 *
 * A quantity and a unit are named as `@spacexr/quantia` names them, so the editor converts, compares and prints them.
 * A numeric port or property always declares one of these. A property named after a port has the unit of the port. A port
 * that carries whatever its user wires declares `any`: "this node
 * has no unit of its own" is a fact a reader needs, and a missing unit does not say it.
 */
export const units = {
    /** The unit of what is wired to the node, or of what its user decides: a sum, a filter, a plot. */
    any: { quantity: "Any" },
    /** A plain number: an index, a count of anything, a logarithm. */
    number: { quantity: "Dimensionless", unit: "none" },
    /** 1 is the whole. */
    ratio: { quantity: "Dimensionless", unit: "ratio" },
    percent: { quantity: "Dimensionless", unit: "percent" },
    /** A number that names a case: the node's documentation lists them. */
    category: { quantity: "Category" },
    persons: { quantity: "Count", unit: "persons" },

    second: { quantity: "Timespan", unit: "s" },
    minute: { quantity: "Timespan", unit: "Min" },
    hertz: { quantity: "Frequency", unit: "Hz" },
    metre: { quantity: "Length", unit: "m" },
    radian: { quantity: "Angle", unit: "r" },
    degree: { quantity: "Angle", unit: "d" },
    radianPerSecond: { quantity: "AngularVelocity", unit: "radps" },
    metrePerSecondSquared: { quantity: "Acceleration", unit: "mps2" },
    /** An acceleration in the unit its source gives: the node does not convert. */
    acceleration: { quantity: "Acceleration" },

    kilogram: { quantity: "Mass", unit: "kg" },
    newton: { quantity: "Force", unit: "N" },
    newtonMetre: { quantity: "Torque", unit: "Nm" },
    kilogramSquareMetre: { quantity: "MomentOfInertia", unit: "kgm2" },

    volt: { quantity: "Voltage", unit: "volt" },
    ampere: { quantity: "Current", unit: "amp" },
    ohm: { quantity: "Resistance", unit: "ohm" },
    henry: { quantity: "Inductance", unit: "H" },
    watt: { quantity: "Power", unit: "watt" },
    voltAmpere: { quantity: "ApparentPower", unit: "VA" },
    voltAmpereReactive: { quantity: "ReactivePower", unit: "var" },
    joule: { quantity: "Energy", unit: "J" },
    wattHour: { quantity: "Energy", unit: "Wh" },

    pascal: { quantity: "Pressure", unit: "Pa" },
    kelvin: { quantity: "Temperature", unit: "k" },
    kilogramPerCubicMetre: { quantity: "Density", unit: "kgpm3" },
    kilogramPerSecond: { quantity: "MassFlow", unit: "kgps" },
    cubicMetrePerSecond: { quantity: "VolumetricFlow", unit: "m3ps" },
    cubicMetre: { quantity: "Volume", unit: "m3" },
    kilogramPerMole: { quantity: "MolarMass", unit: "kgpmol" },

    partPerMillion: { quantity: "Concentration", unit: "ppm" },
    partPerMillionPerMinute: { quantity: "ConcentrationRate", unit: "ppmpmin" },
    perMinute: { quantity: "Frequency", unit: "permin" },
    voltAmpereReactiveSecond: { quantity: "ReactiveEnergy", unit: "vars" },
    newtonMetrePerAmpere: { quantity: "TorqueConstant", unit: "NmpA" },
    voltSecondPerRadian: { quantity: "BackEmfConstant", unit: "Vsprad" },
    newtonMetreSecondPerRadian: { quantity: "RotationalViscousFriction", unit: "Nmsprad" },

    // quantia has no such quantity: named for the reader, neither converted nor compared by the editor.
    newtonMetrePerSecond: { quantity: "TorqueRate", unit: "N.m/s" },
    /** Torque over the square of the angular velocity: the load of a fan. */
    fanCoefficient: { quantity: "QuadraticLoad", unit: "N.m.s2/rad2" },
    /** Volumetric flow through an opening, per area and per pressure difference. */
    leakCoefficient: { quantity: "LeakCoefficient", unit: "m/(s.Pa)" },

    // The gains of a regulator: the unit of what it commands over the unit of what it follows, per second for the
    // integral gain. They are no quantity of their own, so quantia has none.
    voltPerRadianPerSecond: { quantity: "ControlGain", unit: "V/(rad/s)" },
    voltPerRadian: { quantity: "ControlGain", unit: "V/rad" },
    voltPerAmpere: { quantity: "ControlGain", unit: "V/A" },
    voltPerAmpereSecond: { quantity: "ControlGain", unit: "V/(A.s)" },
    amperePerRadianPerSecond: { quantity: "ControlGain", unit: "A/(rad/s)" },
    amperePerRadian: { quantity: "ControlGain", unit: "A/rad" },
    ratioPerRadianPerSecond: { quantity: "ControlGain", unit: "1/(rad/s)" },
    ratioPerRadian: { quantity: "ControlGain", unit: "1/rad" },
} as const satisfies Readonly<Record<string, IUnitExpectation>>;
