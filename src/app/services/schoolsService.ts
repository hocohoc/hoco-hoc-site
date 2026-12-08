import { doc, onSnapshot } from "firebase/firestore"
import { db } from "../firebase/config"
import { Unsubscribe } from "firebase/auth"

export type School = {
    id: string
    name: string
    // Official HCPSS SY26-27 enrollment. Only used for points per student when
    // there is no count of active students.
    // Source: https://www.hcpss.org/f/schools/official-enrollment-26-27.pdf
    enrollment?: number
    score?: number
    // Number of students with at least one point
    activeStudents?: number
}

// Schools need this many students with points to be ranked, so that one or two
// high scorers can't win for a whole school.
export const MIN_ACTIVE_STUDENTS = 5

type Scores = {
    [id: string]: number
}

const schools: School[] = [
    {
        id: "centennial",
        name: "Centennial High School", enrollment: 1427,
    },
    {
        id: "river-hill",
        name: "River Hill High School", enrollment: 1281
    },
    {
        id: "marriots",
        name: "Marriotts Ridge High School", enrollment: 1747
    },
    {
        id: "atholton",
        name: "Atholton High School", enrollment: 1487
    },
    {
        id: "glenelg",
        name: "Glenelg High School", enrollment: 1351
    },
    {
        id: "guilford",
        name: "Guilford Park High School", enrollment: 1655
    },
    {
        id: "hammond",
        name: "Hammond High School", enrollment: 1211
    },
    {
        id: "howard",
        name: "Howard High School", enrollment: 1381
    },
    {
        id: "long-reach",
        name: "Long Reach High School", enrollment: 1141
    },
    {
        id: "hebron",
        name: "Mt. Hebron High School", enrollment: 1286
    },
    {
        id: "oakland",
        name: "Oakland Mills High School", enrollment: 1331,
    },
    {
        id: "resevoir",
        name: "Reservoir High School", enrollment: 1417
    },
    {
        id: "wilde-lake",
        name: "Wilde Lake High School", enrollment: 1195
    },
    //Middle Schools
    {
        id: "bbms",
        name: "Bonnie Branch Middle School", enrollment: 688
    },
    {
        id: "bmms",
        name: "Burleigh Manor Middle School", enrollment: 783
    },
    {
        id: "cms",
        name: "Clarksville Middle School", enrollment: 693
    },
    {
        id: "dms",
        name: "Dunloggin Middle School", enrollment: 581
    },
    {
        id: "elms",
        name: "Elkridge Landing Middle School", enrollment: 693
    },
    {
        id: "emms",
        name: "Ellicott Mills Middle School", enrollment: 687
    },
    {
        id: "fqms",
        name: "Folly Quarter Middle School", enrollment: 688
    },
    {
        id: "gwms",
        name: "Glenwood Middle School", enrollment: 469
    },
    {
        id: "hms",
        name: "Hammond Middle School", enrollment: 687
    },
    {
        id: "hcms",
        name: "Harper's Choice Middle School", enrollment: 400
    },
    {
        id: "lems",
        name: "Lake Elkhorn Middle School", enrollment: 569
    },
    {
        id: "lkms",
        name: "Lime Kiln Middle School", enrollment: 738
    },
    {
        id: "mwms",
        name: "Mayfield Woods Middle School", enrollment: 697
    },
    {
        id: "mvms",
        name: "Mount View Middle School", enrollment: 837
    },
    {
        id: "mhms",
        name: "Murray Hill Middle School", enrollment: 589
    },
    {
        id: "omms",
        name: "Oakland Mills Middle School", enrollment: 418
    },
    {
        id: "pms",
        name: "Patapsco Middle School", enrollment: 691
    },
    {
        id: "pvms",
        name: "Patuxent Valley Middle School", enrollment: 760
    },
    {
        id: "tvms",
        name: "Thomas Viaduct Middle School", enrollment: 724
    },
    {
        id: "wlms",
        name: "Wilde Lake Middle School", enrollment: 674
    },
    { id: "aes", name: "Atholton Elementary School", enrollment: 460 },
    { id: "bses", name: "Bellows Spring Elementary School", enrollment: 693 },
    { id: "bbes", name: "Bollman Bridge Elementary School", enrollment: 706 },
    { id: "bwes", name: "Bryant Woods Elementary School", enrollment: 246 },
    { id: "bpes", name: "Bushy Park Elementary School", enrollment: 642 },
    { id: "cles", name: "Centennial Lane Elementary School", enrollment: 698 },
    { id: "ces", name: "Clarksville Elementary School", enrollment: 527 },
    { id: "cces", name: "Clemens Crossing Elementary School", enrollment: 481 },
    { id: "cres", name: "Cradlerock Elementary School", enrollment: 440 },
    { id: "does", name: "Dayton Oaks Elementary School", enrollment: 666 },
    { id: "dres", name: "Deep Run Elementary School", enrollment: 610 },
    { id: "dles", name: "Ducketts Lane Elementary School", enrollment: 540 },
    { id: "ees", name: "Elkridge Elementary School", enrollment: 733 },
    { id: "fres", name: "Forest Ridge Elementary School", enrollment: 647 },
    { id: "fes", name: "Fulton Elementary School", enrollment: 827 },
    { id: "gces", name: "Gorman Crossing Elementary School", enrollment: 716 },
    { id: "ges", name: "Guilford Elementary School", enrollment: 414 },
    { id: "hes", name: "Hammond Elementary School", enrollment: 755 },
    { id: "hhes", name: "Hanover Hills Elementary School", enrollment: 791 },
    { id: "hses", name: "Hollifield Station Elementary School", enrollment: 570 },
    { id: "ies", name: "Ilchester Elementary School", enrollment: 460 },
    { id: "jhes", name: "Jeffers Hill Elementary School", enrollment: 378 },
    { id: "lwes", name: "Laurel Woods Elementary School", enrollment: 597 },
    { id: "les", name: "Lisbon Elementary School", enrollment: 452 },
    { id: "lfes", name: "Longfellow Elementary School", enrollment: 452 },
    { id: "mwes", name: "Manor Woods Elementary School", enrollment: 697 },
    { id: "nfes", name: "Northfield Elementary School", enrollment: 702 },
    { id: "ples", name: "Phelps Luck Elementary School", enrollment: 712 },
    { id: "pres", name: "Pointers Run Elementary School", enrollment: 763 },
    { id: "rbes", name: "Rockburn Elementary School", enrollment: 585 },
    { id: "rbes2", name: "Running Brook Elementary School", enrollment: 455 },
    { id: "sjles", name: "St. John's Lane Elementary School", enrollment: 591 },
    { id: "sfes", name: "Stevens Forest Elementary School", enrollment: 313 },
    { id: "tses", name: "Talbott Springs Elementary School", enrollment: 427 },
    { id: "ses", name: "Swansfield Elementary School", enrollment: 662 },
    { id: "thes", name: "Thunder Hill Elementary School", enrollment: 419 },
    { id: "ves", name: "Veterans Elementary School", enrollment: 758 },
    { id: "tres", name: "Triadelphia Ridge Elementary School", enrollment: 656 },
    { id: "wles", name: "Waterloo Elementary School", enrollment: 576 },
    { id: "wes", name: "Waverly Elementary School", enrollment: 802 },
    { id: "wfes", name: "West Friendship Elementary School", enrollment: 347 },
    { id: "woes", name: "Worthington Elementary School", enrollment: 370 },
    { id: "homewood", name: "Homewood School", enrollment: 135 },
]

export function getAllSchools(): School[] {
    return schools.sort((a, b) => a.name.localeCompare(b.name));
}

export function getSchoolByID(id: string): School {
    return schools.find(school => school.id == id)
}

export function getPointsPerStudent(school: School): number {
    const students = school.activeStudents || school.enrollment
    return students ? (school.score ?? 0) / students : 0
}

export function onScoresChange(callback: (scores: Scores) => void): Unsubscribe {
    let ref = doc(db, "aggregate/school-scores")
    return onSnapshot(ref, (scores) => {
        callback(scores.data() as Scores)
    })
}

// Number of students with points at each school, kept up to date by the Cloud
// Function in functions/index.js. Empty if it is missing or can't be read.
export function onActiveStudentsChange(callback: (counts: Scores) => void): Unsubscribe {
    let ref = doc(db, "aggregate/school-active-students")
    return onSnapshot(ref, (counts) => {
        callback((counts.data() ?? {}) as Scores)
    }, (err) => {
        console.error("Error fetching active student counts:", err)
        callback({})
    })
}

//TODO add relevant stuff when point/quiz system is finalized
