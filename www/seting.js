let express = require('express')
let path = require('path')
let app = express();
let fs = require('fs');
const PORT = process.env.PORT || 3001;
//let dataUser = []
//let dataUserObj = {
//  name: 'mohamed',
//  age: 25,
//  acount: 'exemple@gmail.com',
//  lang:'en',
//  lastLevel: {
//    lastLevelIdx: 0
//  },
//  "roby":0,
//  "xp": 0,
//  LV: 0,
//  RP: 0,
//  rank: 1
//
//}
//
//dataUser.push(dataUserObj)
//fs.writeFileSync('dataUser.json', JSON.stringify(dataUser, null, 1), 'utf-8')
//
//
// Build the default (all-locked) level structure used to seed data.json the
// very first time the server runs. This used to also run unconditionally at
// the bottom of the file, which overwrote real player progress on every
// restart -- it is now only written when data.json does not exist yet.
if (!fs.existsSync('./data.json')) {
  const dataLevel = [];
  let levelnum = 7
  for (let i = 0; i < 1; i++) {

    let levelsArr = []

    for (let m = 0; m < levelnum; m++) {
      let levelname = 'level' + m;

      let levelObj = {
        [levelname]: {
          'status': 'locked',
          'progress': false,
          'xpAcquired': 50,
          'robyCode': 100,
          'RP': 100
        }
      }
      levelsArr.push(levelObj)
    }

    let sectionName = 'section' + i;
    let dataObj = {
      [sectionName]: levelsArr,
      situation: 'locked',
      completion: false
    }
    dataLevel.push(dataObj);
  }

  fs.writeFileSync('./data.json', JSON.stringify(dataLevel, null, 2), 'utf-8');
}

let JSONImportData = require('./data.json');
//let JSONImportDataUser = require('./dataUser.json');




// levels server
app.use(express.static(__dirname));
app.use(express.json());
const cors = require('cors');
const { request } = require('http');
const console = require('console');
const { json } = require('stream/consumers');
app.use(cors({ origin: '*' }))
const USER_FILE = 'dataUser.json';
const readUser = () => JSON.parse(fs.readFileSync(USER_FILE, 'utf-8'));
const writeUser = (data) => fs.writeFileSync(USER_FILE, JSON.stringify(data, null, 1), 'utf-8');

function getStage() {
  const user = JSON.parse(fs.readFileSync(path.join(__dirname, USER_FILE), 'utf-8'))
  const levelLast = user[0].lastLevel.lastLevelIdx
  const stagePath = path.join(__dirname, 'levels', `level${levelLast}.json`)
  const dataStage = JSON.parse(fs.readFileSync(stagePath, 'utf-8'))

  return { user, levelLast, stagePath, dataStage };
}

app.get('/', (request, response) => {
  response.sendFile(path.join(__dirname, 'CodeNest.html'))
})
const sectionName = 'section0';
const lastIdx = getStage()


for (let i = 0; i < lastIdx; i++) {
  const levelName = 'level' + i;
  JSONImportData[0][sectionName][i][levelName].status = 'open';

}

fs.writeFileSync('data.json', JSON.stringify(JSONImportData, null, 2), 'utf-8');

// Also make sure the player's current level itself (not just the ones
// before it) is open.
{
  const currentLevelName = 'level' + lastIdx;
  if (JSONImportData[0][sectionName][lastIdx]) {
    JSONImportData[0][sectionName][lastIdx][currentLevelName].status = 'open';
  }
}
fs.writeFileSync('data.json', JSON.stringify(JSONImportData, null, 2), 'utf-8');

app.get('/api/levels', (request, response) => {

  const allStatus = []
  for (let i = 0; i < JSONImportData.length; i++) {
    const sectionName = 'section' + i;
    for (let m = 0; m < JSONImportData[i][sectionName].length; m++) {
      const levelName = 'level' + m;
      allStatus.push(JSONImportData[i][sectionName][m][levelName].status)
    }

  }

  response.json(allStatus)
})

app.get('/api/progress', (request, response) => {
  const allProgress = [];
  for (let i = 0; i < JSONImportData.length; i++) {
    const sectionName = 'section' + i;
    for (let m = 0; m < JSONImportData[i][sectionName].length; m++) {
      const levelName = 'level' + m;
      allProgress.push(JSONImportData[i][sectionName][m][levelName].progress);
    }
  }
  response.json(allProgress);
});

app.get('/api/completion/opened', (request, response) => {
  const openedComletion = [];
  for (let i = 0; i < JSONImportData.length; i++) {
    var sectionName = 'section' + i;
    openedComletion.push(JSONImportData[i].completion)
  }
  response.json(openedComletion);
})

// satage server
app.get('/api/last/level', (request, response) => {
  try {
    const { user, levelLast, stagePath, dataStage } = getStage()
    let lang = user[0].lang
    const questionPath = path.join(__dirname, 'question', `question_${lang}.json`)
    let getQuestion = JSON.parse(fs.readFileSync(questionPath, 'utf-8'))
    let stageQuestion = []
    let questionLevel = 'level' + user[0].lastLevel.lastLevelIdx

    

    for (let i = 0; i < Object.keys(getQuestion[0][questionLevel]).length; i++) {
      let questionid = 'question'+i;
      stageQuestion.push(getQuestion[0][questionLevel][questionid])
     
    }


//console.log(stageQuestion)
    response.json(stageQuestion);
  } catch (err) {
    response.status(500).json({ error: err.message });
  }
});
app.get('/api/last/level/id', (request, response) => {
  let lastLevelId = []
  const JSONImportDataUser = JSON.parse(fs.readFileSync('dataUser.json', 'utf-8'));
  const levelLast = JSONImportDataUser[0].lastLevel.lastLevelIdx;
  lastLevelId.push(levelLast)
  response.json(lastLevelId)

})
app.get('/api/comletionStage', (request, response) => {
  try {
    const { levelLast, stagePath, dataStage } = getStage()


    if (levelLast === undefined) {
      throw new Error('lastLevelIdx is missing in dataUser.json');
    }

    if (!fs.existsSync(stagePath)) {
      throw new Error(`File not found: ${dataStage}`);
    }

    let completionStage = []
    for (let i = 0; i < dataStage.length; i++) {
      completionStage.push(dataStage[i].completionStage);

    }
    response.json(completionStage);
  } catch (err) {
    response.status(500).json({ error: err.message });
  }
})
app.post('/api/user/answer', (request, response) => {
  const { stagePath, dataStage } = getStage()
  const userAnswer = request.body;
  let nextIdx = 0;
  for (let i = 0; i < dataStage.length; i++) {
    if (!dataStage[i].completionStage) {
      nextIdx = i;
      break;
    }
  }
  if (dataStage[nextIdx].completionStage) {
    return response.json({ message: 'كل المراحل مكتملة!' });
  }
  dataStage[nextIdx].userAnswerDetect = userAnswer;
  fs.writeFileSync(stagePath, JSON.stringify(dataStage, null, 1), 'utf-8')
  response.sendStatus(200)
})
app.post('/api/answer/correction', (request, response) => {
  const { user, levelLast, stagePath, dataStage } = getStage()

  const correctAnswer = request.body.correctIdx
  const JSONImportDataUser = JSON.parse(fs.readFileSync('dataUser.json', 'utf-8'));

  const levelIdx = levelLast;

  //const JSONImportDataStageUpdate = JSON.parse(fs.readFileSync(dataStage, 'utf-8'));
  let nextIdx = 0;
  for (let i = 0; i < dataStage.length; i++) {
    if (!dataStage[i].completionStage) {
      nextIdx = i;
      break;
    }
  }
  if (dataStage[nextIdx].completionStage) {
    return response.json({ message: 'كل المراحل مكتملة!' });
  }
  dataStage[nextIdx].correction = correctAnswer;
  fs.writeFileSync(stagePath, JSON.stringify(dataStage, null, 1), 'utf-8')
  if (dataStage[nextIdx].correction === 'correct') {

    if (nextIdx === dataStage.length - 1) {

      dataStage[nextIdx].completionStage = true;
      JSONImportData[0]['section0'][levelIdx]['level' + levelIdx].progress = true;


      JSONImportDataUser[0].lastLevel.lastLevelIdx = JSONImportDataUser[0].lastLevel.lastLevelIdx + 1;
      let newLevelIdx = JSONImportDataUser[0].lastLevel.lastLevelIdx;

      if (JSONImportData[0]['section0'][newLevelIdx]) {
        JSONImportData[0]['section0'][newLevelIdx]['level' + newLevelIdx].status = 'open';
      }

      // 4. حفظ البيانات
      fs.writeFileSync('data.json', JSON.stringify(JSONImportData, null, 1), 'utf-8');
      fs.writeFileSync('dataUser.json', JSON.stringify(JSONImportDataUser, null, 1), 'utf-8');

    } else {
      dataStage[nextIdx].completionStage = true;

    }
  }
  fs.writeFileSync(stagePath, JSON.stringify(dataStage, null, 1), 'utf-8')
  response.sendStatus(200)


})
app.post('/api/answer/uncorrection', (request, response) => {
  try {
    const { levelLast, stagePath, dataStage } = getStage()

    const uncorrectAnswer = request.body.correctIdx;
    const JSONImportDataUser = JSON.parse(fs.readFileSync('dataUser.json', 'utf-8'));

    if (levelLast === undefined) throw new Error('lastLevelIdx is missing');
    if (!fs.existsSync(stagePath)) throw new Error(`File not found: ${stagePath}`);
    let nextIdx = 0;
    for (let i = 0; i < dataStage.length; i++) {
      if (!dataStage[i].completionStage) {
        nextIdx = i;
        break;
      }
    }
    if (!Array.isArray(dataStage) || !dataStage[nextIdx]) throw new Error('Stage data missing');
    if (dataStage[nextIdx].completionStage) {
      return response.json({ message: 'كل المراحل مكتملة!' });
    }
    dataStage[nextIdx].correction = uncorrectAnswer;
    fs.writeFileSync(stagePath, JSON.stringify(dataStage, null, 1), 'utf-8');
    if (dataStage[nextIdx].correction === 'uncorrect') {
      dataStage[nextIdx].completionStage = false;
    }
    fs.writeFileSync(stagePath, JSON.stringify(dataStage, null, 1), 'utf-8')
    response.sendStatus(200);
  } catch (err) {

    response.status(500).json({ error: err.message });
  }
});
app.post('/api/Status/update', (request, response) => {
  const { sectionIndex, levelIndex, status, progress } = request.body;
  const sectionName = 'section' + sectionIndex;
  const levelName = 'level' + levelIndex;

  if (
    JSONImportData[sectionIndex] &&
    JSONImportData[sectionIndex][sectionName] &&
    JSONImportData[sectionIndex][sectionName][levelIndex] &&
    JSONImportData[sectionIndex][sectionName][levelIndex][levelName]
  ) {
    JSONImportData[sectionIndex][sectionName][levelIndex][levelName].status = status;
    //  JSONImportData[sectionIndex][sectionName][levelIndex][levelName].progress = progress;
    fs.writeFileSync('data.json', JSON.stringify(JSONImportData, null, 1), 'utf-8');
    response.sendStatus(200);
  } else {
    response.status(400).json({ error: 'Invalid section or level index' });
  }
})

app.post('/api/situation/update', (request, response) => {

  const { sectionIndexSituation, situation, completion } = request.body;
  // const sectionName = 'section' + sectionIndex;

  JSONImportData[sectionIndexSituation].situation = situation;

  fs.writeFileSync('data.json', JSON.stringify(JSONImportData, null, 1), 'utf-8')
  response.sendStatus(200);
})

app.post('/api/comletion/update', (request, response) => {

  const { sectionIndexSituation, situation, completion } = request.body;
  // const sectionName = 'section' + sectionIndex;


  JSONImportData[sectionIndexSituation].completion = completion;
  fs.writeFileSync('data.json', JSON.stringify(JSONImportData, null, 1), 'utf-8')
  response.sendStatus(200);
})

app.post('/api/open/one/level/in/sectionSelected', (request, response) => {
  const { sectionIndex, levelIndex, status, progress } = request.body
  const sectionName = 'section' + sectionIndex;
  const levelName = 'level' + levelIndex;

  JSONImportData[sectionIndex][sectionName][levelIndex][levelName].status = status;
  JSONImportData[sectionIndex][sectionName][levelIndex][levelName].progress = progress;
  fs.writeFileSync('data.json', JSON.stringify(JSONImportData, null, 2), 'utf-8')
  response.sendStatus(200);


})



app.get('/api/test/info', async (request, response) => {
  try {
    const { user, levelLast, stagePath, dataStage } = getStage()
    let info = [];
    const JSONImportDataUser = JSON.parse(fs.readFileSync('dataUser.json', 'utf-8'));
    info.push(JSONImportDataUser, levelLast, stagePath, dataStage);
    response.json(info);
  } catch (err) {
    response.status(500).json({ error: err.message });
  }
});
app.get('/api/answer/editor', (req, response) => {
  try {
    const { levelLast, stagePath, dataStage } = getStage()

    const answerEditor = [];

    if (levelLast === undefined) {
      throw new Error('lastLevelIdx is missing in dataUser.json');
    }

    if (!fs.existsSync(stagePath)) {
      throw new Error(`File not found: ${stagePath}`);
    }
    let nextIdx = 0;
    for (let i = 0; i < dataStage.length; i++) {
      if (!dataStage[i].completionStage) {
        nextIdx = i;
        break;
      }
    }
    if (dataStage[nextIdx].completionStage) {
      return response.json({ message: 'كل المراحل مكتملة!' });
    }
    if (!Array.isArray(dataStage) || !dataStage[nextIdx]) {
      throw new Error('Stage data is missing or not an array');
    }
    if (typeof dataStage[nextIdx].correctAnswerEditor === 'undefined') {
      throw new Error('correctAnswerEditor is missing in stage data');
    }
    answerEditor.push(dataStage[nextIdx].correctAnswerEditor);
    console.log(answerEditor)

    response.json(answerEditor);
  } catch (err) {
    response.status(500).json({ error: err.message });
  }
});


app.get('/api/comparaition/correct/answer', (request, response) => {
  const { user, levelLast, stagePath, dataStage } = getStage()

  try {
    const correctAnswerConsoleArr = [];
    if (levelLast === undefined) {
      throw new Error('lastLevelIdx is missing in dataUser.json');
    }

    if (!fs.existsSync(stagePath)) {
      throw new Error(`File not found: ${stagePath}`);
    }

    let nextIdx = 0;
    for (let i = 0; i < dataStage.length; i++) {
      if (!dataStage[i].completionStage) {
        nextIdx = i;
        break;
      }
    }
    if (dataStage[nextIdx].completionStage) {
      return response.json({ message: 'ALL LEVELS IS COMPLETED!' });
    }
    if (!Array.isArray(dataStage) || !dataStage[nextIdx]) {
      throw new Error('Stage data is missing or not an array');
    }
    if (typeof dataStage[nextIdx].correctAnswerConsole === 'undefined') {
      throw new Error('correctAnswerConsole is missing in stage data');
    }
    correctAnswerConsoleArr.push(dataStage[nextIdx].correctAnswerConsole);
    response.json(correctAnswerConsoleArr);
  } catch (err) {
    console.error('Error in /api/comparaition/correct/answer:', err.message);
    response.status(500).json({ error: err.message });
  }
});

app.get('/api/comparaition/user', (request, response) => {
  const { user, levelLast, stagePath, dataStage } = getStage()

  try {
    const userAnswerArr = [];
    const JSONImportDataUser = JSON.parse(fs.readFileSync('dataUser.json', 'utf-8'));
    if (levelLast === undefined) {
      throw new Error('lastLevelIdx is missing in dataUser.json');
    }
    if (!fs.existsSync(stagePath)) {
      throw new Error(`File not found: ${stagePath}`);
    }

    let nextIdx = 0;
    for (let i = 0; i < dataStage.length; i++) {
      if (!dataStage[i].completionStage) {
        nextIdx = i;
        break;
      }
    }
    if (dataStage[nextIdx].completionStage) {
      return response.json({ message: 'كل المراحل مكتملة!' });
    }
    const userAnswerDetect = dataStage[nextIdx]?.userAnswerDetect;
    if (!userAnswerDetect || userAnswerDetect.userAnswer === undefined) {
      userAnswerArr.push(null);
    } else {
      userAnswerArr.push(userAnswerDetect.userAnswer);
    }
    response.json(userAnswerArr);
  } catch (err) {
    console.error('Error in /api/comparaition/user:', err.message);
    response.status(500).json({ error: err.message });
  }
});
app.get('/api/next/level/completionStage', (request, response) => {
  const { user, levelLast, stagePath, dataStage } = getStage()

  let comletionStageArr = []

  comletionStageArr.push(dataStage[dataStage.length - 1].completionStage)
  response.json(comletionStageArr)
})
app.get('/api/content/lang', (request, response) => {
  const user = readUser()
  let lang = user[0].lang
  let content_lang = `dialogs/dialog_${lang}/content.json`
  const JSONImportDataContentlang = JSON.parse(fs.readFileSync(content_lang, 'utf-8'))
  response.json(JSONImportDataContentlang)

})
app.post('/api/user/lang', (request, response) => {
  const user = readUser();
  user[0].lang = request.body.lang
  writeUser(user)
  response.sendStatus(200)
})
app.get('/api/character/dialog', (request, response) => {
  const { user, levelLast, stagePath, dataStage } = getStage()

  let dialog = []
  //const user = readUser();
  let lang = user[0].lang;
  //const levelLast = JSONImportDataUser[0].lastLevel.lastLevelIdx;
  const dataDialog = path.join(__dirname, 'dialogs', `dialog_${lang}`, `dialog${levelLast}.json`);

  const JSONImportDataDialog = JSON.parse(fs.readFileSync(dataDialog, 'utf-8'));
  for (let i = 0; i < dataStage.length; i++) {
    let introId = 'intro' + i
    dialog.push(JSONImportDataDialog[introId])

  }

  response.json(dialog);




})
app.get('/api/character/img', (request, response) => {
  const { user, levelLast, stagePath, dataStage } = getStage()

  let characterimg = []
  const lang = user[0].lang;
  const dataDialog = `dialogs/dialog_${lang}/dialog` + levelLast + '.json';
  const JSONImportDataDialog = JSON.parse(fs.readFileSync(dataDialog, 'utf-8'));
  for (let i = 0; i < dataStage.length; i++) {
    const stageId = dataStage[i].stageId;
    let introId = 'intro' + i
    const dialogArr = dataStage[introId];
    if (Array.isArray(dialogArr)) {
      dialogArr.forEach(item => {
        //console.log(item.emotion);
        characterimg.push(item.emotion)
      });
    }
    //characterimg.push(JSONImportDataDialog[introId])
    //console.log(JSONImportDataDialog[introId].emotion)
  }

  response.json(characterimg)
})

//app.get('/api/character/img', (request, response) => {
//  let characterimg = []
//  const JSONImportDataUser = require('./dataUser.json');
//  const levelLast = JSONImportDataUser[0].lastLevel.lastLevelIdx;  
//  const dataStage = 'levels/level' + levelLast + '.json';
//  const JSONImportDataStage = JSON.parse(fs.readFileSync(dataStage, 'utf-8'));
//  const dataDialog = 'dialogs/dialog' + levelLast + '.json';
//  const JSONImportDataCharacterImg = JSON.parse(fs.readFileSync(dataDialog, 'utf-8'))
//  for (let i = 0; i < JSONImportDataCharacterImg.length; i++) {
//    const idStage = JSONImportDataStage[i].stageId;
//    let introId = 'intro' + i;
//    console.log(JSONImportDataCharacterImg[introId].emotion)
//    characterimg.push(JSONImportDataCharacterImg[introId].emotion)
//    //JSONImportDataCharacterImg[introId].forEach(item => characterimg.push(item.emotion))
//  }
//
//  response.json(characterimg)
//})

app.get('/api/character/cutSeen', (request, response) => {
  const { user, levelLast, stagePath, dataStage } = getStage()
  let cutseenArr = []
  for (let i = 0; i < dataStage.length; i++) {
    cutseenArr.push(dataStage[i].cutSeen)

  }

  response.json(cutseenArr)
})

app.get('/api/robyCode', (request, response) => {
  const { user } = getStage()
  let robyArr = [];
  const sectionName = 'section0';
  const lastIdx = user[0].lastLevel.lastLevelIdx;

  for (let i = 0; i <= lastIdx; i++) {
    const levelName = 'level' + i;
    let roby = JSONImportData[0][sectionName][i][levelName].robyCode;
    robyArr.push(roby);

  }
  response.json(robyArr);
})
app.post('/api/store/roby', (request, response) => {
  const user = readUser();
  user[0].roby = request.body.robyReward;
  writeUser(user);
  response.sendStatus(200);
})
app.get('/api/roby/show', (request, response) => {
  const { user } = getStage()
  let getRoby = [];
  let totalRoby = user[0].roby;
  getRoby.push(totalRoby);
  response.json(getRoby);
})
app.get('/api/XP', (request, response) => {
  const { user } = getStage()
  const XPArr = [];
  const sectionName = 'section0';
  const lastIdx = user[0].lastLevel.lastLevelIdx;
  for (let i = 0; i <= lastIdx; i++) {
    const levelName = 'level' + i;
    let XP = JSONImportData[0][sectionName][i][levelName].xpAcquired;
    XPArr.push(XP);

  }
  response.json(XPArr);
})
app.post('/api/store/XP', (request, response) => {
  const user = readUser();
  user[0].xp += request.body.XPReward;
  writeUser(user);
  response.sendStatus(200);


})
app.get('/api/level/id', (request, response) => {
  const { user, levelLast, stagePath, dataStage } = getStage()
  const arr_ID = [];
  for (let i = 0; i < dataStage.length; i++) {
    arr_ID.push(dataStage[i].stageId);
    // console.log(arr_ID);

  }
  response.json(arr_ID);

})
app.get('/api/convert/xp/to/LV', (request, response) => {
  const JSONImportDataUser = JSON.parse(fs.readFileSync('dataUser.json', 'utf-8'));
  let xp = JSONImportDataUser[0].xp;
  response.json(xp);
})
app.post('/api/user/lv', (request, response) => {
  const user = readUser();
  user[0].LV = request.body.userLV;
  writeUser(user);
  response.sendStatus(200);
})
app.get('/api/user/LV/show', (request, response) => {
  const JSONImportDataUser = JSON.parse(fs.readFileSync('dataUser.json', 'utf-8'));
  let LV_show = JSONImportDataUser[0].LV;
  response.json(LV_show);
})

app.get('/api/RP', (request, response) => {
  const { user } = getStage()
  let RP_Arr = []
  const sectionName = 'section0';
  const lastIdx = user[0].lastLevel.lastLevelIdx;
  for (let i = 0; i <= lastIdx; i++) {
    const levelName = 'level' + i;
    let RP = JSONImportData[0][sectionName][i][levelName].RP;
    RP_Arr.push(RP);

  }
  response.json(RP_Arr);
})
app.post('/api/stor/RP', (request, response) => {
  const user = readUser();
  user[0].RP += request.body.RPReward;
  writeUser(user);
  response.sendStatus(200);
});
app.get('/api/convert/RP/to/rank', (request, response) => {
  const JSONImportDataUser = JSON.parse(fs.readFileSync('dataUser.json', 'utf-8'));
  let RP = JSONImportDataUser[0].RP;
  response.json(RP);
})
app.post('/api/user/rank', (request, response) => {
  const user = readUser();
  user[0].rank = request.body.rank;
  writeUser(user);
  response.sendStatus(200);
})


app.use((err, req, res, next) => {
  console.error(' Express Uncaught Error:', err);
  if (res.headersSent) {
    return next(err);
  }
  res.status(500).json({ error: 'Internal Server Error', details: err.message });
});

app.listen(PORT, "localhost", () => {
  console.log(`Server is running on port ${PORT}`);

  console.log('http://' + 'localhost' + ':' + PORT + '/CodeNest.html')
  console.log('http://' + 'localhost' + ':' + PORT + '/stage.html')
  console.log('http://' + 'localhost' + ':' + PORT + '/into/intro.html')
});