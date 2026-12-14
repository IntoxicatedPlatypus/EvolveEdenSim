export function ArmyRating(params, size) {
    if (size === undefined) {
        size = 25;
    }
    var rating = size;

    /* Game code subtracts 1 for tech >= 5 to skip bunk beds.  Here that gets skipped in the HTML selection values themselves */
    let weaponTech = params.weaponTech;

    if (weaponTech > 1) {
        /* Sniper bonus doesn't apply to the base value of 1 or the Cyborg Soldiers upgrade */
        weaponTech -= params.weaponTech >= 10 ? 2 : 1;
        if (params.sniper) {
            weaponTech *= 1 + weaponTech * TraitSelect(params.sniper, 0.03, 0.04, 0.06, 0.08, 0.09, 0.1, 0.11);
        }
        if (params.centaur_thralls) {
            weaponTech *= 1 + weaponTech * 0.08 * Fathom(params, params.centaur_thralls);
        }
        weaponTech += params.weaponTech >= 10 ? 2 : 1;
    }

    rating *= weaponTech;

    rating *= 1 + (params.tactical * 0.05);
    if (params.zealotry) {
        rating *= 1 + (params.temples * 0.01);
    }
    if (params.puny) {
        rating *= TraitSelect(params.puny, 0.8, 0.82, 0.85, 0.9, 0.94, 0.96, 0.97);
    }
    if (params.claws) {
        rating *= TraitSelect(params.claws, 1.05, 1.08, 1.12, 1.25, 1.32, 1.35, 1.38);
    }
    if (params.scorpid_thralls) {
        rating *= 1 + 0.25 * Fathom(params, params.scorpid_thralls);
    }
    if (params.chameleon) {
        rating *= TraitSelect(params.chameleon, 1.03, 1.05, 1.1, 1.2, 1.25, 1.3, 1.35);
    }
    if (params.apexPredator) {
        rating *= TraitSelect(params.apexPredator, 1.1, 1.15, 1.2, 1.3, 1.4, 1.45, 1.5);
    }
    if (params.sharkin_thralls) {
        rating *= 1 + 0.3 * Fathom(params, params.sharkin_thralls);
    }
    if (params.swift) {
        rating *= TraitSelect(params.swift, 1.2, 1.35, 1.55, 1.75, 1.85, 1.9, 1.92);
    }
    if (params.fiery) {
        rating *= TraitSelect(params.fiery, 1.2, 1.3, 1.4, 1.65, 1.7, 1.72, 1.74);
    }
    if (params.balorg_thralls) {
        rating *= 1 + 0.65 * Fathom(params, params.balorg_thralls);
    }
    if (params.sticky) {
        rating *= TraitSelect(params.sticky, 1.03, 1.05, 1.08, 1.15, 1.18, 1.2, 1.22);
    }
    if (params.pinguicula_thralls) {
        rating *= 1 + 0.15 * Fathom(params, params.pinguicula_thralls);
    }
    if (params.pathetic) {
        rating *= TraitSelect(params.pathetic, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.88);
    }
    if (params.astrology == "aries") {
        rating *= 1 + Math.round((params.astroWish ? 12 : 10) * AstroMod(params)) / 100;
    }
    if (params.governor == "soldier") {
        rating *= params.bureaucratic_efficiency ? 1.3 : 1.25;
    }
    if (params.rage) {
        rating *= 1.05;
    }
    if (params.elemental) {
        rating *= TraitSelect(params.elemental, 1.01, 1.02, 1.04, 1.06, 1.08, 1.1, 1.2);
    }
    if (params.ocularPower && params.ocular_disintegration) {
        rating *= TraitSelect(params.ocularPower, 1.05, 1.125, 1.25, 1.375, 1.5, 1.625, 1.75);
    }
    if (params.psychic) {
        let boost = 0;
        if (params.channel_assault) {
            boost += +(TraitSelect(params.psychic, 15, 20, 30, 40, 50, 60, 65) / 50000 * params.nightmare * params.channel_assault).toFixed(3);
        }
        rating *= 1 + boost;
    }
    if (params.tusk) {
        let moisture = 0;
        switch (params.biome) {
            case 'oceanic':
            case 'swamp':
                moisture = 30;
                break;
            case 'eden':
            case 'forest':
            case 'grassland':
            case 'savanna':
                moisture = 20;
                break;
            case 'tundra':
            case 'taiga':
                moisture = 10;
                break;
            default:
                break;
        }
        rating *= 1 + Math.round(moisture * TraitSelect(params.tusk, 0.4, 0.5, 0.75, 1, 1.2, 1.4, 1.6)) / 100 / 2;
    }
    if (params.grenadier) {
        rating *= TraitSelect(params.grenadier, 2, 2.1, 2.25, 2.5, 2.75, 3, 3.25);
    }
    if (params.rejuvenated) {
        rating *= 1.05;
    }
    if (params.government == "autocracy") {
        let bonus = (params.governor == "bureaucrat") ? 40 : 35;
        if (params.bureaucratic_efficiency) {
            bonus += (params.governor == "bureaucrat") ? 10 : 5;
        }
        rating *= 1 + bonus / 100;
    }
    if (params.universe == "evil") {
        if (params.authority > 100) {
            let dark = params.dark_energy;
            if (params.harmony > 0) {
                dark *= 1 + params.harmony * 0.01;
            }
            if (params.evil_lemon) {
                dark *= 1 + params.evil_lemon * 0.03;
            }
            let boost = (params.authority - 100) / params.authority * 0.75;
            boost *= 1 + ((Math.log2(10 + dark) - 3.321928094887362) / 10);
            rating *= 1 + boost;
        } else {
            rating *= params.authority / 100;
        }
    }

    rating = Math.floor(rating);

    let racialModifier = 1;
    if (params.hivemind) {
        let breakpoint = TraitSelect(params.hivemind, 13, 12, 11, 10, 8, 7, 6);
        if (size <= breakpoint) {
            racialModifier *= (size * 0.05) + (1 - breakpoint * 0.05);
        } else {
            racialModifier *= 1 + (1 - (0.99 ** (size - breakpoint)));
        }
    }
    if (params.antid_thralls) {
        racialModifier *= 1 + (1 - (0.99 ** (size * Fathom(params, params.antid_thralls) / 4))) / 2;
    }
    if (params.cannibal) {
        racialModifier *= TraitSelect(params.cannibal, 1.06, 1.08, 1.1, 1.15, 1.2, 1.22, 1.24);
    }
    if (params.mantis_thralls) {
        racialModifier *= 1 + 0.15 * Fathom(params, params.mantis_thralls);
    }
    if (params.ooze) {
        racialModifier *= TraitSelect(params.ooze, 0.75, 0.8, 0.85, 0.88, 0.9, 0.92, 0.94);
    }
    if (params.government == "democracy") {
        let malus = (params.governor == "bureaucrat") ? 1 : 5;
        racialModifier *= 1 - malus / 100;
    }
    if (params.universe == "magic") {
        racialModifier *= 0.75;
        if (params.witch_hunter) {
            racialModifier *= 0.75;
        }
        if (params.warRitual) {
            let boost = params.warRitual / (params.warRitual + 75);
            if (params.witch_hunter) {
                boost *= 2.5;
            }
            racialModifier *= 1 + boost;
        }
    }
    if (params.highPop) {
        racialModifier *= TraitSelect(params.highPop, 0.5, 0.5, 0.34, 0.26, 0.212, 0.18, 0.158);
    }
    rating *= racialModifier;

    if (params.parasite) {
        if (size == 1) {
            rating += 2;
        } else if (size > 1) {
            rating += 4;
        }
    }

    if (rating <= 0 && size > 0) {
        rating = 0.01;
    }

    return rating;
}

export function ArmourRating(params, dead) {
    let armor = 0;
    let high = 0;
    if (params.scales) {
        armor += TraitSelect(params.scales, 0, 1, 1, 2, 2, 2, 2);
    }
    if (params.armorTech) {
        armor += params.armorTech;
    }
    if (params.highPop) {
        high = armor * PopFactor(params) - 1;
    }
    if (params.armored) {
        armor += Math.floor(dead * TraitSelect(params.armored, 0.1, 0.15, 0.25, 0.5, 0.7, 0.8, 0.85));
    }
    if (params.tortoisan_thralls) {
        armor += Math.floor(dead * Fathom(params, params.tortoisan_thralls));
    }

    return {
        low: armor,
        high: armor + high
    };
}

export function TraitSelect(trait_rank, rank_tenth, rank_quarter, rank_half, rank_1, rank_2, rank_3, rank_4) {
    switch (trait_rank || 1) {
        case 0.1:
            return rank_tenth;
        case 0.25:
            return rank_quarter;
        case 0.5:
            return rank_half;
        case 1:
        default:
            return rank_1;
        case 2:
            return rank_2;
        case 3:
            return rank_3;
        case 4:
            return rank_4;
    }
}

export function AstroMod(params) {
    let mod = 1;
    if (params.astrologer) {
        let bonus = TraitSelect(params.astrologer, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7);
        if (params.unfavored) {
            mod -= bonus;
        } else {
            mod += bonus;
        }
    }
    if (params.unfavored) {
        mod *= TraitSelect(params.unfavored, -1.75, -1.5, -1.25, -1, -0.75, -0.5, -0.25);
    }
    return mod;
}

function Fathom(params, thralls) {
    let active = Math.min(100, thralls);
    if (params.torturers && active > params.torturers) {
        active -= Math.ceil((active - params.torturers) / 3);
    }
    return (active / 100) * (params.nightmare / 5);
}

export function PopFactor(params) {
    if (params.highPop) {
        return TraitSelect(params.highPop, 2, 2, 3, 4, 5, 6, 7);
    } else {
        return 1;
    }
}

export function Rand(min, max) {
    return Math.floor(Math.random() * (max - min)) + min;
}

export function RankUp(rank) {
    switch (rank) {
        default:
        case 0:
            return 0;
        case 0.1:
            return 0.25;
        case 0.25:
            return 0.5;
        case 0.5:
            return 1;
        case 1:
            return 2;
        case 2:
            return 3;
        case 3:
        case 4:
            return 4;
    }
}

export function RankDown(rank) {
    switch (rank) {
        default:
        case 0:
            return 0;
        case 0.1:
        case 0.25:
            return 0.1;
        case 0.5:
            return 0.25;
        case 1:
            return 0.5;
        case 2:
            return 1;
        case 3:
            return 2;
        case 4:
            return 3;
    }
}

export function GetStarSign() {
    let date = new Date();
    if (date.getMonth() == 2 && date.getDate() >= 21 || date.getMonth() == 3 && date.getDate() <= 19) {
        return 'aries';
    } else {
        return 'other';
    }
}

export function FortressDetection(params) {
    let detection = 100;

    if (params.camoTech)
        detection -= params.camoTech

    if (params.camoTech == 30 && params.bunkers)
        detection = Math.max(detection - params.bunkers * 3, 0)

    return detection;
}

export function Ambush(params) {
    let size = PopFactor(params) * 25;

    let armyRating = ArmyRating(params, PopFactor(params));
    let detection = FortressDetection(params);

    let successChance = Math.ceil(armyRating) / (detection * 2);
    if (successChance > 1)
        successChance = 1;

    let failureChance = 1 - successChance;

    let successDeaths = 0;
    for (let i = 0; i < size; i++) {
        //DEAD CALC
        let deaths = 0;
        let armour = ArmourRating(params, i);
        for (let j = armour.low; j <= armour.high; j++) {
            if (j == 0) {
                deaths += i / (armour.high - armour.low + 1);
            }
            else {
                for (let r = 0; r < j; r++) {
                    deaths += Math.max(i - r, 0) / (armour.high - armour.low + 1) / j;
                }
            }
        }
        successDeaths += deaths / size;
    }

    let failureDeaths = size;

    //Ex(T) = P(S)Ex(S) + P(F)Ex(F)
    //      = P(S)Ex(S) + P(F)(size + Ex(T))
    //      = P(S)Ex(S) + P(F) size + P(F)Ex(T)
    //Ex(T) (1 - P(F)) = P(S)Ex(S) + P(F) size
    //Ex(T) = (P(S)Ex(S) + P(F) size) / (1 - P(F))
    //      = (P(S)Ex(S) + P(F) size) / P(S)

    return {
        successChance: successChance,
        deaths: successChance * successDeaths + failureChance * failureDeaths,
        deathsPercentage: (successChance * successDeaths + failureChance * failureDeaths) / size,
        expectedAttacks: params.fortPatrols / successChance,
        expectedDeaths: params.fortPatrols * (successChance * successDeaths + failureChance * failureDeaths) / (successChance)
    };
}

export function Raid(params) {
    let size = PopFactor(params) * 50;

    let patrols = Math.floor(params.fortPatrols * 2.5) * PopFactor(params);

    if (patrols >= size) {
        return {
            successChance: 0,
            damage: 0,
            deaths: size,
            deathsPercentage: 1,
            expectedAttacks: Infinity,
            expectedDeaths: Infinity
        };
    }

    let detection = FortressDetection(params);
    let maxDetectionDeaths = Math.max(Math.ceil(PopFactor(params) * detection / 2), 1);
    let maxDeaths = Math.max(patrols + maxDetectionDeaths, size);

    let deaths = [];
    for (let i = 0; i < maxDeaths; i++)
        deaths[i] = 0;

    for (let i = 0; i < maxDetectionDeaths; i++) {
        //DEAD CALC
        let armour = ArmourRating(params, patrols + i);

        for (let j = armour.low; j <= armour.high; j++) {
            if (j == 0) {
                deaths[patrols + i] += 1 / maxDetectionDeaths / (armour.high - armour.low + 1);
            }
            else {
                for (let r = 0; r < j; r++) {
                    let d = Math.max(0, Math.min(patrols + i - r, size));
                    deaths[d] += 1 / maxDetectionDeaths / (armour.high - armour.low + 1) / j;
                }
            }
        }
    }
    if (params.noDmgFail) {
        let damage = [];

        let successChance = 0;

        for (let i = 0; i < maxDeaths; i++) {
            damage[i] = 0;

            let remaining = size - i;
            let dmg = Math.ceil(ArmyRating(params, remaining));

            if (dmg > 0) {
                let cap = Math.min(5000, dmg);
                let steps = Math.floor(cap / 50);
                let rem = cap % 50;
                damage[i] = 50 * steps * (steps - 1) / 2 + rem * steps;
                if (dmg > cap)
                    damage[i] += (dmg - cap) * 100;

                if (dmg > 50)
                    successChance += deaths[i] * (dmg - 50) / dmg;

                damage[i] /= dmg;
            }

            damage[i] *= deaths[i];
        }

        let successDeaths = 0;
        for (let i = 0; i < maxDeaths; i++)
            successDeaths += i * deaths[i];

        let expectedDeaths = 0;
        for (let i = 0; i < maxDeaths; i++) {
            if (damage[i] > 0)
                expectedDeaths += i * (deaths[i] ** 2) / damage[i];
            else
                expectedDeaths += i * deaths[i];
        }

        return {
            successChance: successChance,
            damage: damage.reduce((a, b) => a + b, 0),
            deaths: successDeaths,
            deathsPercentage: successDeaths / size,
            expectedAttacks: params.fortReady / damage.reduce((a, b) => a + b, 0),
            expectedDeaths: params.fortReady * expectedDeaths
        };
    }
    else {
        let damage = [];

        for (let i = 0; i < maxDeaths; i++) {
            damage[i] = 0;

            let remaining = size - i;
            let dmg = Math.ceil(ArmyRating(params, remaining));

            if (dmg > 0) {
                let cap = Math.min(5000, dmg);
                let steps = Math.floor(cap / 50);
                let rem = cap % 50;
                damage[i] = 50 * steps * (steps - 1) / 2 + rem * steps;
                if (dmg > cap)
                    damage[i] += (dmg - cap) * 100;

                damage[i] /= dmg;
            }

            damage[i] *= deaths[i];
        }

        let successDeaths = 0;
        for (let i = 0; i < maxDeaths; i++)
            successDeaths += i * deaths[i];

        let expectedDeaths = 0;
        for (let i = 0; i < maxDeaths; i++) {
            if (damage[i] > 0)
                expectedDeaths += i * (deaths[i] ** 2) / damage[i];
            else
                expectedDeaths += i * deaths[i];
        }

        return {
            successChance: 1,
            damage: damage.reduce((a, b) => a + b, 0),
            deaths: successDeaths,
            deathsPercentage: successDeaths / size,
            expectedAttacks: params.fortReady / damage.reduce((a, b) => a + b, 0),
            expectedDeaths: params.fortReady * expectedDeaths
        };
    }
}

export function Siege(params) {
    let size = PopFactor(params) * 100;

    let patrols = Math.floor(params.fortPatrols * (1 + params.fortReady / 20)) * PopFactor(params);

    if (patrols >= size) {
        return {
            successChance: 0,
            damage: 0,
            deaths: size,
            deathsPercentage: 1,
            expectedAttacks: Infinity,
            expectedDeaths: Infinity
        };
    }

    let remain = size - patrols;
    let detection = FortressDetection(params);
    let maxDetectionDeaths = Math.max(PopFactor(params) * detection, 1);
    let maxDeaths = Math.max(patrols + maxDetectionDeaths, size);

    let deaths = [];
    for (let i = 0; i < maxDeaths; i++)
        deaths[i] = 0;

    for (let i = 0; i < maxDetectionDeaths; i++) {
        //DEAD CALC
        let armour = ArmourRating(params, patrols + i);

        for (let j = armour.low; j <= armour.high; j++) {
            if (j == 0) {
                deaths[patrols + i] += 1 / maxDetectionDeaths / (armour.high - armour.low + 1);
            }
            else {
                for (let r = 0; r < j; r++) {
                    let d = Math.max(0, Math.min(patrols + i - r, size));
                    deaths[d] += 1 / maxDetectionDeaths / (armour.high - armour.low + 1) / j;
                }
            }
        }
    }


    let extraDeaths = [];
    for (let i = 0; i < maxDeaths; i++) {
        extraDeaths[i] = 0;

        let remaining = size - i;
        for (let j = 0; j < remaining; j++) {
            //DEAD CALC
            let armour = ArmourRating(params, j);

            for (let k = armour.low; k <= armour.high; k++) {
                if (k == 0) {
                    extraDeaths[i] += j / remaining / (armour.high - armour.low + 1);
                }
                else {
                    for (let r = 0; r < k; r++) {
                        let d = Math.max(0, j - r);
                        extraDeaths[i] += d / remaining / (armour.high - armour.low + 1) / k;
                    }
                }
            }
        }
    }

    if (params.noDmgFail) {
        let damage = [];

        let successChance = 0;

        for (let i = 0; i < maxDeaths; i++) {
            damage[i] = 0;

            let remaining = size - i;
            let dmg = Math.ceil(ArmyRating(params, remaining));

            if (dmg > 0) {
                let cap = Math.min(50000, dmg);
                let steps = Math.floor(cap / 50);
                let rem = cap % 50;
                damage[i] = 50 * steps * (steps - 1) / 2 + rem * steps;
                if (dmg > cap)
                    damage[i] += (dmg - cap) * 1000;

                if (dmg > 50)
                    successChance += deaths[i] * (dmg - 50) / dmg;

                damage[i] /= dmg;
            }

            damage[i] *= deaths[i] * 0.1;
        }

        let successDeaths = 0;
        for (let i = 0; i < maxDeaths; i++)
            successDeaths += (i + extraDeaths[i]) * deaths[i];

        let expectedDeaths = 0;
        for (let i = 0; i < maxDeaths; i++) {
            if (damage[i] > 0)
                expectedDeaths += (i + extraDeaths[i]) * (deaths[i] ** 2) / damage[i];
            else
                expectedDeaths += (i + extraDeaths[i]) * deaths[i];
        }

        return {
            successChance: successChance,
            damage: damage.reduce((a, b) => a + b, 0),
            deaths: successDeaths,
            deathsPercentage: successDeaths / size,
            expectedAttacks: params.fortStrength / damage.reduce((a, b) => a + b, 0),
            expectedDeaths: params.fortStrength * expectedDeaths
        };
    }
    else {
        let damage = [];

        for (let i = 0; i < maxDeaths; i++) {
            damage[i] = 0;

            let remaining = size - i;
            let dmg = Math.ceil(ArmyRating(params, remaining));

            if (dmg > 0) {
                let cap = Math.min(50000, dmg);
                let steps = Math.floor(cap / 50);
                let rem = cap % 50;
                damage[i] = 50 * steps * (steps - 1) / 2 + rem * steps;
                if (dmg > cap)
                    damage[i] += (dmg - cap) * 1000;

                damage[i] /= dmg;
            }

            damage[i] *= deaths[i] * 0.1;
        }

        let successDeaths = 0;
        for (let i = 0; i < maxDeaths; i++)
            successDeaths += (i + extraDeaths[i]) * deaths[i];

        let expectedDeaths = 0;
        for (let i = 0; i < maxDeaths; i++) {
            if (damage[i] > 0)
                expectedDeaths += (i + extraDeaths[i]) * (deaths[i] ** 2) / damage[i];
            else
                expectedDeaths += (i + extraDeaths[i]) * deaths[i];
        }

        return {
            successChance: 1,
            damage: damage.reduce((a, b) => a + b, 0),
            deaths: successDeaths,
            deathsPercentage: successDeaths / size,
            expectedAttacks: params.fortStrength / damage.reduce((a, b) => a + b, 0),
            expectedDeaths: params.fortStrength * expectedDeaths
        };
    }
}