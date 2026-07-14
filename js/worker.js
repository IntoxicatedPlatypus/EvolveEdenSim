import { HealRate, TickLength, TrainingRate, ArmyRating, TraitSelect, AstroMod, Rand, PopFactor, SoldierRequirement } from './functions.js';

var gStop = false;

/*
    Every message has a 'cmd' field to specify the message type.  For each cmd, there may be other fields

    Messages FROM main TO worker:
        'start'                 - Start a simulation
            id                      - Worker index ID
            simId                   - Sim number
            params                  - Sim parameters
            stats                   - Pre-initialized statistics
        'stop'                  - Stop the simulation
        
    Messages FROM worker TO main:
        'progress'              - Update for progress bar
            increment               - Progress increment as a percentage of the sim
        'done'                  - Simulation finished
            id                      - Worker index ID
            stats                   - Result stats
        'stopped'               - Simulation stopped after a stop request
            stats                   - Partial result stats
*/
onmessage = function (e) {
    switch (e.data.cmd) {
        case 'start':
            SimStart(e.data.id, e.data.simId, e.data.params, e.data.stats);
            break;
        case 'stop':
            gStop = true;
            break;
        default:
            break;
    }

    return;
}

self.onerror = function (e) {
    console.log(e.message);
    postMessage({ cmd: 'error', e: e });
}

function SimStart(id, simId, params, stats) {
    let tickLength = TickLength(params);
    var sim = {
        id: id,
        simId: simId,
        tick: 0,
        ticks: Math.round(params.hours * 3600 * 1000 / tickLength),
        tickLength: tickLength,
        threat: params.threat,
        soldiers: params.garrison,
        maxSoldiers: params.garrison,
        landers: params.landers,
        soldierRating: 0,
        wounded: 0,
        healRate: 0,
        trainingProgress: 0,
        trainingRate: 0,
        money: params.moneyCap,
        mercCounter: 0,
        clickerCounter: 0,
        day: Rand(0, params.orbit),
        temp: 1,
        weather: 0,
        lastEvent: -1,
        progress: 0,
        done: false,
        fail: false
    };
    /* Calculate patrol rating and training rate ahead of time for efficiency */
    sim.soldierRating = Math.round(ArmyRating(params));
    sim.trainingRate = TrainingRate(params);
    sim.healRate = HealRate(params);

    LogResult(stats, " -- Sim " + sim.simId.toString().padStart(Math.floor(Math.log10(params.sims)) + 1, 0) + " --\n");

    gStop = false;

    SimScheduler(params, sim, stats);
}

function SimScheduler(params, sim, stats) {
    if (gStop) {
        SimCancel(sim, params, stats);
    } else {
        setTimeout(function () {
            SimRun(sim, params, stats);
        }, 0);
    }
}

function SimRun(sim, params, stats) {
    const ticks_per_bloodwar = 20;
    var startTime = Date.now();
    var newProgress;
    var progressIncrement;

    while (sim.tick < sim.ticks) {
        if (sim.tick % ticks_per_bloodwar == 0) {
            if (params.cautious || params.tusk) {
                UpdateWeather(sim, params, stats);
            }

            /* Fight demons */
            TritonWar(params, sim, stats);

            if (sim.soldiers < sim.maxSoldiers && params.failCondition === "soldier")
                sim.fail = true;

            if (sim.landers < params.landers && params.failCondition === "lander")
                sim.fail = true;

            if (sim.landers < params.landers * 0.75 && params.failCondition === "25%")
                sim.fail = true;

            /* End the sim if fail condition is reached */
            if (sim.fail) {
                stats.failures++;
                stats.failureTicks += sim.tick;

                if (stats.minFailureTicks > sim.tick) {
                    stats.minFailureTicks = sim.tick
                }

                break;
            }


            if (sim.soldiers < 0) {
                let deadLanders = Math.floor((-sim.soldiers + 2) / SoldierRequirement(params, 1));

                sim.landers -= deadLanders;
                sim.soldiers += SoldierRequirement(params, deadLanders);
            }
            if (sim.soldiers > SoldierRequirement(params, 1) && sim.landers < params.landers) {
                let gain = Math.floor(sim.soldiers / SoldierRequirement(params, 1));
                gain = Math.min(gain, params.landers - sim.landers);
                sim.soldiers -= gain * SoldierRequirement(params, 1);
                sim.landers += gain;
            }

            if (sim.wounded > 0) {
                HealSoldiers(params, sim, stats);
            }

            if (params.hireMercs == "governor") {
                HireMercs(params, sim, stats);
            }

            /* 1/3 chance to reduce merc counter -- we assume Signing Bonus was researched. */
            if (sim.mercCounter > 0) {
                let rolls = PopFactor(params);
                for (let i = 0; i < rolls && sim.mercCounter > 0; i++) {
                    if (Rand(0, 3) == 0) {
                        sim.mercCounter--;
                    }
                }
            }
        }

        if (sim.soldiers < sim.maxSoldiers) {
            TrainSoldiers(params, sim, stats);
        }
        sim.money += params.moneyIncome * (sim.tickLength / 1000);
        if (sim.money > params.moneyCap) {
            sim.money = params.moneyCap;
        }
        if (params.hireMercs == "script" || params.hireMercs == "autoclick") {
            HireMercs(params, sim, stats);
        }
        stats.totalGarrison += (sim.soldiers);

        sim.tick++;
        stats.ticks++;

        if (sim.tick % ticks_per_bloodwar == 0) {
            newProgress = Math.floor(100 * sim.tick / sim.ticks);
            progressIncrement = newProgress - sim.progress;
            if (progressIncrement >= 1 || newProgress == 100) {
                self.postMessage({
                    cmd: 'progress',
                    increment: progressIncrement
                });
                sim.progress = newProgress;
            }
            /* Only check the time occasionally.  Checking on every tick is bad for performance */
            let msElapsed = Date.now() - startTime;
            if (msElapsed > 50) {
                /* Yield CPU */
                SimScheduler(params, sim, stats);
                return;
            }
        }

        if (gStop) {
            SimCancel(sim, params, stats);
            return;
        }
    }
    if (sim.tick >= sim.ticks) {
        LogResult(stats, "Survived!\n");
        LogResult(stats, "\n");
    }
    else {
        LogResult(stats, "Died after " + (stats.ticks * sim.tickLength / 1000 / 3600).toFixed(3) + "h\n");
        LogResult(stats, "\n");
    }

    /* Report any remaining unreported progress.  Every finished sim should report 100% even if
       it fails early. */
    if (sim.progress < 100) {
        progressIncrement = 100 - sim.progress;
        self.postMessage({
            cmd: 'progress',
            increment: progressIncrement
        });
    }

    sim.done = true;

    /* Report finished results */
    self.postMessage({
        cmd: 'done',
        id: sim.id,
        stats: stats
    });
}

function SimCancel(sim, params, stats) {
    self.postMessage({
        cmd: 'stopped',
        stats: stats
    });
}


function TritonWar(params, sim, stats) {
    stats.tritonWars++;

    stats.totalWounded += sim.wounded;
    if (sim.wounded > stats.maxWounded) {
        stats.maxWounded = sim.wounded;
    }

    LogVerbose(sim, params,
        "T " + sim.tick +
        " ; soldiers " + sim.soldiers +
        " ; wounded " + sim.wounded +
        " ; threat " + sim.threat);

    if (sim.threat <= 1000) {
        let upper = params.encDataAnalysis ? 125 : 100;
        sim.threat += Rand(25, upper);
    }
    stats.totalPreFightThreat += sim.threat;
    if (sim.threat < stats.minPreFightThreat) {
        stats.minPreFightThreat = sim.threat;
    }
    if (sim.threat > stats.maxPreFightThreat) {
        stats.maxPreFightThreat = sim.threat;
    }

    let wound_cap = Math.ceil(PopFactor(params) * sim.threat / 5);

    let wounded = sim.wounded - sim.soldiers;
    let died = 0;


    if (wounded > 0) {
        died = Rand(0, wounded + 1);
        sim.soldiers -= died;
        sim.wounded -= died;
        stats.soldiersKilled += died;
    }
    let defense;
    if (wounded > 0 || sim.landers < params.landers) {
        defense = ArmyRating(params, sim, SoldierRequirement(params, sim.landers), wounded);
    }
    else
        defense = sim.soldierRating;

    let kills = Math.min(Rand(0, defense), sim.threat);
    sim.threat -= kills;

    let hurt = Rand(0, SoldierRequirement(params, sim.landers) + 1);
    if (hurt > wound_cap)
        hurt = wound_cap;
    if (params.armored)
        hurt -= PopFactor(params);
    if (params.scales)
        hurt -= PopFactor(params);
    if (params.armorTech)
        hurt -= PopFactor(params) * params.armorTech;
    if (hurt < 0)
        hurt = 0;

    if (params.revive) {
        let revive = Rand(0, died + 1);
        sim.soldiers += revive;
        stats.soldiersRevived += revive;
    }

    if (hurt > sim.soldiers + SoldierRequirement(params, sim.landers) - sim.wounded)
        hurt = sim.soldiers + SoldierRequirement(params, sim.landers) - sim.wounded;

    sim.wounded += hurt;

    stats.totalHurt += hurt;
    if (stats.maxHurt < hurt)
        stats.maxHurt = hurt;

    stats.totalLanders += sim.landers;
    if (stats.minLanders > sim.landers)
        stats.minLanders = sim.landers;

    stats.totalPostFightThreat += sim.threat;
    if (sim.threat < stats.minPostFightThreat) {
        stats.minPostFightThreat = sim.threat;
    }
    if (sim.threat > stats.maxPostFightThreat) {
        stats.maxPostFightThreat = sim.threat;
    }

    if (params.failCondition === "control") {
        wounded = sim.wounded - sim.soldiers;
        if (wounded > 0 || sim.landers < params.landers) {
            defense = ArmyRating(params, sim, SoldierRequirement(params, sim.landers), wounded);
        }
        else
            defense = sim.soldierRating;

        let danger = sim.threat - defense;
        if (danger > 0) {
            sim.fail = true;
        }
    }

    LogVerbose(sim, params,
        " ; postThreat " + sim.threat +
        " ; wounded " + hurt +
        " ; dead " + died +
        "\n");
}

function TrainSoldiers(params, sim, stats) {
    if (sim.soldiers >= sim.maxSoldiers) {
        return;
    }

    sim.trainingProgress += sim.trainingRate;

    if (sim.trainingProgress >= 100) {
        let trained = Math.floor(sim.trainingProgress / 100);
        sim.soldiers += trained;
        stats.soldiersTrained += trained;
        sim.trainingProgress -= trained * 100;
    }
}

function HireMercs(params, sim, stats) {
    var result;
    do {
        result = TryBuyMerc(params, sim, stats);
    } while (result == true);

    if (sim.money < stats.minMoney) {
        stats.minMoney = sim.money;
    }
    return;
}

function TryBuyMerc(params, sim, stats) {

    /* Filter out no-buy cases in stages to avoid calculating merc price every time */

    switch (params.hireMercs) {
        case "off":
            return false;
        case "governor": /* Governor task: Merc Recruitment */
        case "script": /* Volch Script */
            if (sim.soldiers + params.mercBuffer >= sim.maxSoldiers) {
                return false;
            }
            /* else proceed */
            break;
        case "autoclick": /* Autoclick */
            sim.clickerCounter++;
            if ((sim.clickerCounter * sim.tickLength) / 1000 < params.clickerInterval) {
                return false;
            } else {
                sim.clickerCounter = 0;
                if (sim.soldiers >= sim.maxSoldiers) {
                    return false;
                }
            }
            break;
        default: return false;
    }

    var price = MercPrice(params, sim, stats);
    if (price > sim.money) {
        return false;
    }

    switch (params.hireMercs) {
        case "governor":
            let reserve = params.moneyCap * (params.mercReserve / 100);
            if (sim.money + params.moneyIncome < reserve && price > params.moneyIncome) {
                return false;
            }
            break;
        case "script":
            var moneyThreshold = params.moneyCap * (params.scriptCapThreshold / 100.0);
            var incomeThreshold = params.moneyIncome * params.scriptIncome;

            if (sim.money > moneyThreshold || price <= incomeThreshold) {
                break;
            } else {
                return false;
            }
        default:
            return false;
    }

    /* Passed all checks.  Hire a merc */
    sim.money -= price;
    sim.soldiers++;
    if (sim.hellSoldiers < sim.maxHellSoldiers) {
        sim.hellSoldiers++;
    }
    stats.mercCosts += price;
    sim.mercCounter++;
    stats.mercsHired++;

    if (price > stats.maxMercPrice) {
        stats.maxMercPrice = price;
    }

    return true;
}

function MercPrice(params, sim, stats) {
    var price = Math.round((1.24 ** sim.soldiers) * 75) - 50;
    if (price > 25000) {
        price = 25000;
    }
    if (sim.mercCounter > 0) {
        price *= 1.1 ** sim.mercCounter;
    }
    if (params.brute) {
        price *= TraitSelect(params.brute, 0.85, 0.8, 0.75, 0.5, 0.4, 0.35, 0.3);
    }
    if (params.orc_thralls) {
        price *= 0.5 * Fathom(params, params.orc_thralls);
    }
    if (params.highPop) {
        price *= TraitSelect(params.highPop, 0.5, 0.5, 0.34, 0.26, 0.212, 0.18, 0.158);
    }

    /* Convert to millions */
    price /= 1000000.0;

    return price;
}

function HealSoldiers(params, sim, stats) {
    if (sim.wounded <= 0) {
        return;
    }

    var healRate = sim.healRate;
    var healed = Math.floor(healRate);

    var chance = healRate - healed;
    if (Math.random() <= chance)
        healed++;

    sim.wounded -= healed;
    if (sim.wounded < 0) {
        sim.wounded = 0;
    }
}

function UpdateWeather(sim, params, stats) {
    sim.day++;
    if (sim.day >= params.orbit) {
        sim.day = 0;
    }

    /* TODO: cata / decay */

    if (params.orbit_decayed) {
        sim.temp = 1;
        sim.weather = -1;
    }
    if (Rand(0, 5) == 0) {

        let season = 0;
        if (params.elliptical) {
            season = Math.floor(sim.day / Math.round(params.orbit / 6));
            season = Math.min(3, Math.round(season * 4 / 6));
        } else {
            /* Yes, season 4 is a thing in the real game too... */
            season = Math.floor(sim.day / Math.round(params.orbit / 4));
        }

        let temp = Rand(0, 3);
        let sky = Rand(0, 5);
        /* Wind doesn't need to be simmed at the moment */
        /* let wind = Rand(0, 3); */

        switch (params.biome) {
            case 'oceanic':
            case 'swamp':
                if (sky > 0 && Rand(0, 3) == 0) {
                    sky--;
                }
                break;
            case 'tundra':
            case 'taiga':
                if (season == 3) {
                    temp = 0;
                } else if (temp > 0 && Rand(0, 2) == 0) {
                    temp--;
                }
                break;
            case 'desert':
                if (sky < 4 && Rand(0, 2) == 0) {
                    sky++;
                }
                break;
            case 'ashland':
                if (Rand(0, 2) == 0) {
                    if (sky < 1) {
                        sky++;
                    } else if (sky > 2) {
                        sky--;
                    }
                }
            /* Falls through */
            case 'volcanic':
                if (season == 1) {
                    temp = 2;
                } else if (temp < 2 && Rand(0, 2) == 0) {
                    /* Permafrost check -- ashland / volcanic can't be permafrost? */
                    temp++;
                }
                break;
            default:
                break;
        }

        switch (season) {
            case 0:
                if (sky > 0 && Rand(0, 3) == 0) {
                    sky--;
                }
                break;
            case 1:
                if (temp < 2 && Rand(0, 3) == 0) {
                    temp++;
                }
                break;
            case 2:
                /* Skip wind
                if (wind > 0 && Rand(0, 3) == 0) {
                    wind--;
                }
                */
                break;
            case 3:
                if (temp > 0 && Rand(0, 3) == 0) {
                    temp--;
                }
                break;
            default:
                break;
        }

        /* Skip wind
        if (params.stormy && wind > 0 && Rand(0, 2) == 0) {
            // rejuvenated also affects wind here
            wind--;
        }
        */

        if (sky == 0) {
            sim.weather = 0;
        } else if (sky >= 1 && sky <= 2) {
            sim.weather = 1;
        } else {
            sim.weather = 2;
            /* Don't sim darkness, as weather 2 and weather 1 are the same for our purposes...
            
            if (params.darkness) {
                if (Rand(0, 7 - TraitSelect( params.darkness, 0, 1, 2, 3, 4, 5, 6 )) == 0) {
                    sim.weather = 1;
                }
            }
            */
        }

        if (temp == 0) {
            let min_temp = 0;
            if (season == 1 || params.biome == 'hellscape' || (params.biome == 'eden' && season != 3)) {
                /* Permafrost check -- hellscape can't be permafrost? */
                min_temp = 1;
            }
            sim.temp = Math.max(min_temp, sim.temp - 1);
        } else if (temp == 2) {
            let max_temp = 2;
            if (season == 3 || (params.biome == 'eden' && season != 1)) {
                max_temp = 1;
            }
            sim.temp = Math.min(max_temp, sim.temp + 1);
        }
    }

    if (sim.weather == 0) {
        stats.rainy++;
        if (sim.temp > 0) {
            stats.wet++;
        }
    }
}

function LogResult(stats, str) {
    stats.outputStr += str;
}

function LogVerbose(stats, params, str) {
    if (!params.verbose)
        return;
    LogResult(stats, str);
}

function TimeStr(sim) {
    let seconds = Math.round(sim.tick * sim.tickLength / 1000);
    let minutes = Math.floor(seconds / 60);
    seconds = seconds % 60;
    let hours = Math.floor(minutes / 60);
    minutes = minutes % 60;

    let str = "";

    if (hours < 100) {
        str += "0";
    }
    if (hours < 10) {
        str += "0";
    }
    str += hours.toString() + ":";
    if (minutes < 10) {
        str += "0";
    }
    str += minutes.toString() + ":";
    if (seconds < 10) {
        str += "0";
    }
    str += seconds.toString();

    return str;
}