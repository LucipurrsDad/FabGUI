import QtQuick
import QtQuick.Window

Item {
    id: material

    enum Mode { Automatic, Day, Night }
    property int mode: OpalMaterial.Automatic
    property int transitionDuration: 1500

    // Share one live, opaque backdrop texture across panes. The host maps
    // each pane's top left into that texture's logical pixel coordinates.
    property Item backdrop: null
    property point backdropOrigin: Qt.point(x, y)
    property size backdropSize: Qt.size(backdrop ? backdrop.width : 0,
                                       backdrop ? backdrop.height : 0)
    property real radius: 16
    property real substrateDensity: 1
    property color substrateTint: "white"
    property real indexOfRefraction: 1.45
    property real refractionStrength: 0.86
    property real internalScattering: 0.48
    property real opticalDepth: 1
    property real spectralIntensity: 0.84
    property real mineralScale: 62
    property real mineralComplexity: 0.78
    property real internalParallax: 0.80
    property real surfaceReflectivity: 0.80
    property real edgeThickness: 18
    property real edgeHighlightIntensity: 0.88
    property real grainSize: 1
    property real grainSizeRandomness: 0
    property real iridescence: .35
    property real inclusions: 0
    property real viewAngle: 0

    readonly property bool available: backdrop !== null && backdropSize.width > 0
        && backdropSize.height > 0 && GraphicsInfo.api !== GraphicsInfo.Software
        && GraphicsInfo.api !== GraphicsInfo.Unknown
    readonly property color foreground: surfaceEffect.night >= 0.5 ? "#ffffff" : "#0b1220"

    Rectangle {
        anchors.fill: parent
        visible: !material.available
        radius: material.radius
        color: surfaceEffect.night >= 0.5 ? "#222633" : "#e4e9ed"
    }

    ShaderEffect {
        id: surfaceEffect
        anchors.fill: parent
        visible: material.available
        fragmentShader: "opal.frag.qsb"

        property bool initialized: false
        property real night: material.mode === OpalMaterial.Night
            || (material.mode === OpalMaterial.Automatic && Application.styleHints.colorScheme === Qt.Dark) ? 1 : 0
        Behavior on night {
            enabled: surfaceEffect.initialized && material.transitionDuration > 0 && material.available
            NumberAnimation {
                duration: material.transitionDuration
                easing.type: Easing.InOutSine
            }
        }
        Component.onCompleted: initialized = true

        property Item backdrop: material.backdrop
        property point backdropOrigin: material.backdropOrigin
        property size backdropSize: material.backdropSize
        property size paneSize: Qt.size(width, height)
        property real radius: Math.max(0, Math.min(material.radius, width / 2, height / 2))
        property vector4d tintAndNight: Qt.vector4d(material.substrateTint.r, material.substrateTint.g,
                                                    material.substrateTint.b, night)
        property vector4d optics: Qt.vector4d(material.substrateDensity, material.indexOfRefraction,
                                              material.refractionStrength, material.internalScattering)
        property vector4d mineral: Qt.vector4d(material.opticalDepth, material.spectralIntensity,
                                               material.mineralScale, material.mineralComplexity)
        property vector4d surface: Qt.vector4d(material.internalParallax, material.surfaceReflectivity,
                                               material.edgeThickness, material.edgeHighlightIntensity)
        property vector4d gemstone: Qt.vector4d(material.grainSize, material.grainSizeRandomness,
                                                 material.iridescence, material.inclusions)
        property real viewAngle: material.viewAngle
    }
}
