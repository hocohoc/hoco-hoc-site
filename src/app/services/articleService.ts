import { db } from "../firebase/config"
import { DocumentReference, arrayRemove, arrayUnion, collection, deleteField, doc, getDoc, getDocs, increment, setDoc, updateDoc, writeBatch } from "firebase/firestore"


export type Article = {
    id: string
    title: string,
    description: string,
    content: string,
    video?: {
        url: string,
        type?: string,
        captionsUrl?: string,
        transcript?: string,
        audioDescriptionUrl?: string
    },
    tags: string[],
    sectionID: string,
    index: number,
    sponsor?: {
        name: string,
        imageUrl: string,
        siteUrl: string
        message?: string; 
    }
    quiz?: {
        points: number
    }
}

export type Section = {
    id: string,
    index: number,
    title: string,
    description: string,
    points: {
        [articleID: string]: number
    }
    articles: DocumentReference[]
}

//for admin
// Creating refuses an id that is already taken. Editing writes only the fields
// the editor changes: a merge replaces arrays and maps whole, so writing the
// editor's copy of `articles` or `points` could drop articles added since.
export async function createSection(section: Section, editing = false) {
    let ref = doc(db, "sections/" + section.id)
    if (editing) {
        await updateDoc(ref, {
            title: section.title,
            description: section.description,
            index: section.index
        })
        return
    }
    if ((await getDoc(ref)).exists()) {
        throw new Error(`A section with the id "${section.id}" already exists.`)
    }
    await setDoc(ref, section)
}

export async function incrementViewCount() {
    let ref = doc(db, "aggregate/stats");
    await updateDoc(ref, {
        totalViews: increment(1)
    })
}

export async function createArticle(article: Article, section_id: string, editing = true) {
    let ref = doc(db, "articles/" + article.id)
    if (!editing && (await getDoc(ref)).exists()) {
        throw new Error(`An article with the id "${article.id}" already exists.`)
    }

    // Quiz points are owned by setArticleQuiz, which keeps the article, its
    // section and the quiz docs in step. Never write them from the article form:
    // its copy can be stale and would make the shown cap differ from what the
    // quiz actually awards.
    const { quiz: _quiz, ...articleFields } = article
    // A cleared video is left as undefined by the editor, which Firestore
    // rejects; remove the field instead.
    const payload: Record<string, unknown> = { ...articleFields }
    if ("video" in payload && !payload.video) payload.video = deleteField()
    await setDoc(ref, payload, { merge: true })
    await updateDoc(doc(db, "sections/" + section_id), {
        articles: arrayUnion(ref)
    })
}

export async function deleteArticle(articleId: string, sectionId?: string) {
    const articleRef = doc(db, "articles/" + articleId)
    const sections = await getDocs(collection(db, "sections"))
    const batch = writeBatch(db)

    batch.delete(articleRef)
    batch.delete(doc(db, "quizzes/" + articleId + "-quiz"))
    batch.delete(doc(db, "quiz-ans/" + articleId + "-quiz"))

    sections.forEach(section => {
        const articleRefs = (section.data().articles || []) as DocumentReference[]
        const referencesArticle = articleRefs.some(ref => ref.id === articleId)

        if (referencesArticle || section.id === sectionId) {
            batch.update(section.ref, {
                articles: arrayRemove(articleRef),
                ["points." + articleId]: deleteField()
            })
        }
    })

    await batch.commit()
}

export async function deleteSection(sectionId: string) {
    const [articles, sections] = await Promise.all([
        getDocs(collection(db, "articles")),
        getDocs(collection(db, "sections"))
    ])
    const ownedArticleIds = articles.docs
        .filter(article => article.data().sectionID === sectionId)
        .map(article => article.id)
    const ownedArticleRefs = ownedArticleIds.map(articleId => doc(db, "articles/" + articleId))
    const batch = writeBatch(db)

    ownedArticleIds.forEach(articleId => {
        batch.delete(doc(db, "articles/" + articleId))
        batch.delete(doc(db, "quizzes/" + articleId + "-quiz"))
        batch.delete(doc(db, "quiz-ans/" + articleId + "-quiz"))
    })

    if (ownedArticleRefs.length > 0) {
        sections.forEach(section => {
            if (section.id === sectionId) return

            const articleRefs = (section.data().articles || []) as DocumentReference[]
            const staleArticleIds = ownedArticleIds.filter(articleId =>
                articleRefs.some(ref => ref.id === articleId)
            )

            if (staleArticleIds.length > 0) {
                const updates: Record<string, unknown> = {
                    articles: arrayRemove(...ownedArticleRefs)
                }
                staleArticleIds.forEach(articleId => {
                    updates["points." + articleId] = deleteField()
                })
                batch.update(section.ref, updates)
            }
        })
    }

    batch.delete(doc(db, "sections/" + sectionId))
    await batch.commit()
}

export async function getSections(): Promise<Section[]> {
    const sectionsRef = collection(db, "sections")

    const sections = await getDocs(sectionsRef)
    let result: Section[] = []

    sections.forEach(section => {
        const data = section.data()
        result.push({ id: section.id, ...data } as Section)
    })

    return result
}

export async function getSection(sectionId: string): Promise<Section> {
    const sectionDoc = await getDoc(doc(db, "sections/" + sectionId))
    const sectionData = sectionDoc.data()

    return { id: sectionDoc.id, ...sectionData } as Section
}

// An article's own `quiz.points` can be stale (older article saves wrote it
// from the editor's copy), while the section's `points` map is written together
// with the quiz docs the checker awards from. Show the section's value so the
// listed points and caps match what a quiz actually awards.
function withAwardedQuizPoints(article: Article, section?: Partial<Section>): Article {
    const awarded = section?.points?.[article.id]
    if (!article.quiz || typeof awarded !== "number" || awarded <= 0) return article
    return { ...article, quiz: { ...article.quiz, points: awarded } }
}

export async function getAllArticles(): Promise<Article[]> {
    const [articles, sections] = await Promise.all([
        getDocs(collection(db, "articles")),
        getDocs(collection(db, "sections"))
    ])
    const sectionsById = new Map(sections.docs.map(s => [s.id, s.data() as Partial<Section>]))

    let result: Article[] = [];

    articles.forEach(article => {
        const data = { id: article.id, ...article.data() } as Article
        result.push(withAwardedQuizPoints(data, sectionsById.get(data.sectionID)))
    })

    return result;
}

export async function getArticleFromID(articleId: string): Promise<Article> {

    const articleDoc = await getDoc(doc(db, "articles/" + articleId))
    if (articleDoc.data()) {
        let article: Article = { id: articleDoc.id, ...articleDoc.data() } as Article
        if (article.quiz && article.sectionID) {
            const sectionDoc = await getDoc(doc(db, "sections/" + article.sectionID))
            article = withAwardedQuizPoints(article, sectionDoc.data() as Partial<Section> | undefined)
        }
        return article;
    } else {
        throw new Error("Article not found!")
    }
}

export async function getArticleFromRef(articleRef: DocumentReference): Promise<Article> {
    return getArticleFromID(articleRef.id)
}

export async function setArticleQuiz(articleID: string, sectionID: string, hasQuiz: boolean, pts: number) {
    const articleRef = doc(db, "articles/" + articleID)
    const sectionRef = doc(db, "sections/" + sectionID)
    await updateDoc(articleRef, {
        quiz: hasQuiz ? {
            points: pts
        } : deleteField()
    })
    await updateDoc(sectionRef, {
        ["points." + articleID]: hasQuiz ? pts : 0
    })
}
