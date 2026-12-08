// Stand-in figures for cast members that are not built yet, at the cast's scale
// (cast/puddle/scale.mjs). A scene uses the real figure as soon as its module exists.
import { ellipsePts } from '../../src/core/geom.mjs';
import { figure } from '../../src/figure.mjs';

// Bertram, facing left, head lowered toward the water. Ground point between his feet.
export function bertramStandIn() {
  const pink = '#f2a7a7', snout = '#e48a8a', mud = '#7a5232', line = '#8a4a4e';
  const leg = (name, x, far) => [
    { name, group: far ? name : 'body', pts: [[x - 34, -150], [x + 34, -150], [x + 30, -40], [x + 27, -4], [x - 27, -4], [x - 30, -40]], smooth: 0.5, fill: far ? '#e59a9c' : pink },
    { name: name + 'mud', kind: 'mark', pts: [[x - 34, -62], [x - 12, -70], [x + 10, -60], [x + 34, -68], [x + 30, 0], [x - 30, 0]], smooth: 0.7, fill: mud, clip: name },
  ];
  const heart = [[0, 22], [-30, -6], [-34, -28], [-18, -40], [0, -24], [18, -40], [34, -28], [30, -6]].map(([x, y]) => [x * 1.25 + 70, y * 1.25 - 232]);
  return figure('bertram', [
    ...leg('legFarBack', 200, true), ...leg('legFarFront', -90, true),
    { name: 'tail', kind: 'line', pts: [[318, -270], [352, -292], [356, -322], [336, -330], [326, -312], [344, -298]], color: line, width: 10, taper: [0, 0.6] },
    { name: 'body', group: 'body', pts: ellipsePts(40, -218, 290, 158, 14), fill: pink, light: 0.4 },
    ...leg('legBack', 250, false), ...leg('legFront', -140, false),
    { name: 'heart', kind: 'mark', pts: heart, smooth: 0.8, fill: mud, clip: 'body' },
    { name: 'earFar', pts: [[-150, -330], [-128, -432], [-92, -338]], smooth: 0.6, fill: '#e59a9c' },
    { name: 'head', group: 'body', pts: ellipsePts(-205, -232, 112, 104, 12), fill: pink, light: 0.4 },
    { name: 'snout', pts: [[-262, -236], [-326, -226], [-338, -184], [-322, -146], [-258, -140], [-232, -186]], fill: snout },
    { name: 'nostril', kind: 'mark', pts: ellipsePts(-322, -186, 6, 14, 8), fill: line },
    { name: 'earNear', pts: [[-232, -318], [-262, -396], [-206, -440], [-158, -322]], smooth: 0.7, fill: pink },
    { name: 'earFlop', kind: 'mark', pts: [[-250, -388], [-206, -438], [-196, -372]], smooth: 0.6, fill: snout },
    { name: 'eye', kind: 'mark', pts: ellipsePts(-232, -262, 9, 11, 8), fill: '#1e1a1c' },
    { name: 'smile', kind: 'line', pts: [[-256, -150], [-226, -140], [-196, -156]], color: line, width: 6 },
  ], { contact: { cx: 40, cy: 0, rx: 300, ry: 26 }, anchors: { snout: [-334, -186], head: [-205, -232] } });
}
