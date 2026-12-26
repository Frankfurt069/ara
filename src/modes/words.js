/** Words of the map in a text for the player: {the} = das Salzwerk, {of} = des Salzwerks, {map} = Salzwerk. Every info.text of a mode may use them. */
export const fill = (text, map) => text?.replace(/\{(the|of|map)\}/g, (_, k) => ({ the: map?.the ?? 'das Salzwerk', of: map?.of ?? 'des Salzwerks', map: map?.name ?? 'Salzwerk' })[k]);
