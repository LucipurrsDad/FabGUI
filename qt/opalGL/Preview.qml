import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import QtQuick.Window

Window {
    id: preview
    width: 1000
    height: 640
    minimumWidth: 520
    minimumHeight: 400
    visible: true
    title: "FabGUI — Native OpalGL"

    Item {
        id: background
        anchors.fill: parent

        Image {
            anchors.fill: parent
            source: "../../static/backgrounds/Gold-Gate-wallpaper-dark.png"
            fillMode: Image.PreserveAspectCrop
        }

        Rectangle {
            // Move this reference through the pane to see refraction directly.
            x: 0
            y: position.value * parent.height
            width: parent.width
            height: 5
            color: "#c7ebff"
        }
    }

    ShaderEffectSource {
        id: sharedBackdrop
        anchors.fill: background
        sourceItem: background
        visible: false
    }

    ColumnLayout {
        anchors {
            left: parent.left
            right: parent.right
            top: parent.top
            margins: 24
        }
        spacing: 8

        RowLayout {
            ComboBox {
                id: variant
                model: ["Automatic", "Day — Milky Opal", "Night — Black Opal"]
                Accessible.name: "Appearance mode"
            }
            Label { color: "white"; text: "Move the backdrop reference" }
            Slider {
                id: position
                Layout.fillWidth: true
                value: 0.59
                Accessible.name: "Backdrop reference position"
            }
        }
        Label {
            visible: !pane.available
            color: "white"
            text: "OpalGL requires a GPU-backed Qt Quick shader and a backdrop texture."
            wrapMode: Text.WordWrap
            Layout.fillWidth: true
        }
    }

    OpalMaterial {
        id: pane
        x: (preview.width - width) / 2
        y: (preview.height - height) / 2
        width: preview.width * 0.67
        height: preview.height * 0.52
        radius: 28
        backdrop: sharedBackdrop
        mode: variant.currentIndex

        Text {
            anchors { top: parent.top; left: parent.left; margins: 26 }
            text: "OpalGL"
            color: pane.foreground
            font.pixelSize: 30
            font.weight: Font.DemiBold
        }
    }
}
