// express module 불러오기
const express = require('express');

// 라우터 생성
const router = express.Router();

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const imageDataPath = path.join(__dirname, '../data/postImages.json');

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        const filename = Date.now() + ext;
        cb(null, filename);
    }
});

const upload = multer({
    storage: storage,
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('이미지 파일만 업로드할 수 있습니다.'));
        }
    },
    limits: {
        fileSize: 5 * 1024 * 1024
    }
});

// 로그인 확인
router.use((req, res, next) => {
    if (!req.session.userid) {
        return res.redirect('/users/login');
    }

    next();
});
// 라우팅 설정
router.route('/write')
.get((req,res)=>{
    if (!req.session.userid) {
        return res.redirect('/users/login');
    }

    res.render('write', {
        userid: req.session.userid
    });
})
.post(upload.single('image'), async(req,res)=>{
    if (!req.session.userid) {
        return res.redirect('/users/login');
    }

    const userid = req.session.userid;

    const {title, content} = req.body;

    if (!title || !content) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    // mysql 모듈 불러오기
    const dbConn = require('../db/dbConnect');
    // 글 등록
   try{
    let sql = `insert into board values(NULL, ?, ?, ?, 0, now(), '')`;
    let [results] = await dbConn.query(sql, [userid, title, content]);

if (req.file) {
    fs.mkdirSync(path.dirname(imageDataPath), { recursive: true });

    let imageData = {};
    if (fs.existsSync(imageDataPath)) {
        imageData = JSON.parse(fs.readFileSync(imageDataPath, 'utf8'));
    }

    imageData[results.insertId] = `/uploads/${req.file.filename}`;
    fs.writeFileSync(imageDataPath, JSON.stringify(imageData, null, 4));
}

    console.log('글 등록 성공:', results);
    return res.redirect('/board/list');
} catch(err) {
    console.error('쿼리 실행 오류:', err);
    return res.status(400).send('쿼리 실행 오류');
}
});
// 글 목록
router.route('/list{/*page}')
.get(async (req, res)=> {
    let page = Number(req.params.page || 0);
    let keyword = (req.query.keyword || '').trim();

    let pageCount = 5;
    let totalPage = 0;
    let offset = 0;

    let dbConn = require('../db/dbConnect');

    try {
        let sql;
        let results;

        if (keyword) {
            sql = 'select count(*) as cnt from board where title like ? or content like ?';
            [results] = await dbConn.query(sql, [`%${keyword}%`, `%${keyword}%`]);
        } else {
            sql = 'select count(*) as cnt from board';
            [results] = await dbConn.query(sql);
        }

        let totalCount = results[0].cnt;
        totalPage = Math.ceil(totalCount / pageCount);

        if (totalPage === 0) {
            page = 0;
        } else {
            if (page < 0) page = 0;
            if (page >= totalPage) page = totalPage - 1;
        }

        offset = page * pageCount;

    } catch(err) {
        console.error('전체 글수 조회 오류:', err);
        return res.status(400).send('전체 글수 조회 오류');
    }

    try {
        let sql;
        let rows;

        if (keyword) {
            sql = `select idx, userid, title, reg_date, hit
                   from board
                   where title like ? or content like ?
                   order by idx desc
                   limit ?, ?`;

            [rows] = await dbConn.query(sql, [
                `%${keyword}%`,
                `%${keyword}%`,
                offset,
                pageCount
            ]);
        } else {
            sql = `select idx, userid, title, reg_date, hit
                   from board
                   order by idx desc
                   limit ?, ?`;

            [rows] = await dbConn.query(sql, [offset, pageCount]);
        }

        let imageData = {};
        if (fs.existsSync(imageDataPath)) {
        imageData = JSON.parse(fs.readFileSync(imageDataPath, 'utf8'));
        }

        return res.render('list', {
        rows: rows,
        page: page,
        totalPage: totalPage,
        keyword: keyword,
        imageData: imageData
        });

    } catch(err) {
        console.error(`${page} 페이지 글 목록 조회 오류:`, err);
        return res.status(400).send('게시판 목록 조회 오류');
    }
});

//글보기
router.route('/view/:idx')
.get(async (req, res)=>{
    let idx = req.params.idx;
    let page = req.query.page || 0;
    //db연결
    let dbConn = require('../db/dbConnect');

      function n12br(str){
        if(typeof str !=='string' ) return str;
        return str.replace(/\n/g, '<br>');
    }


    try{
        let sql = `select * from board where idx = ${idx}`;
        let[rows] = await dbConn.query(sql);
        if (rows.length == 0) return res.status(400).send('글이 존재하지 않습니다');
        if (req.session.userid !== rows[0].userid) {
            let hitSql = 'update board set hit = hit + 1 where idx = ?';
            await dbConn.query(hitSql, [idx]);

            rows[0].hit = Number(rows[0].hit) + 1;
        }
        rows[0].content = n12br(rows[0].content);

        let imageData = {};
        if (fs.existsSync(imageDataPath)) {
        imageData = JSON.parse(fs.readFileSync(imageDataPath, 'utf8'));
        }

        return res.render('view', {
        row: rows[0],
        page: page,
        loginUserid: req.session.userid,
        image: imageData[idx] || null
        });
        } catch(err) {
            console.error(`${idx} 글번호 조회 오류:`, err);
            return res.status(400).send('글 조회 오류');
        }
    }); 
//글 수정
router.route('/edit/:idx')
.get(async (req, res)=>{
    let idx = req.params.idx;
    //db연결
    let dbConn = require('../db/dbConnect');
 
    try{
        let sql = `select * from board where idx = ${idx}`;
        let[rows] = await dbConn.query(sql);
        if (rows.length == 0) return res.status(400).send('글이 존재하지 않습니다');
        let imageData = {};
        if (fs.existsSync(imageDataPath)) {
        imageData = JSON.parse(fs.readFileSync(imageDataPath, 'utf8'));
    }

        return res.render('edit', {
        row: rows[0],
        image: imageData[idx] || null
    });
    } catch(err) {
        console.error(`${idx} 글번호 조회 오류:`, err);
        return res.status(400).send('글 조회 오류');
    }
})
.post(upload.single('image'), async (req, res)=>{
    //글 번호 파라메터
    let idx = req.params.idx;
     // post data 얻기
    const {userid, title, content} = req.body;
    if( !userid || !title || !content) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    } 
    // mysql 모듈 불러오기
    const dbConn = require('../db/dbConnect');
    // 글 수정
    try{
        let sql = `update board set title = '${title}',content = '${content}' where idx = ${idx}`;
        let [results] = await dbConn.query(sql);

        if (req.file) {
        let imageData = {};

        if (fs.existsSync(imageDataPath)) {
        imageData = JSON.parse(fs.readFileSync(imageDataPath, 'utf8'));
        }

        imageData[idx] = `/uploads/${req.file.filename}`;
        fs.writeFileSync(imageDataPath, JSON.stringify(imageData, null, 4));
    }
return res.render('edit_res', {error:false});
    } catch(err) {
        console.error('업데이트 쿼리 실행 오류:', err);
        return res.render('edit_res', {error:true});
    }
});

//글 삭제
router.route('/del/:idx')
.get((req, res)=>{
    let idx = req.params.idx;
    return res.render('del');
})
.post(async (req, res)=>{
    let idx = req.params.idx;

    // mysql 모듈 불러오기
    const dbConn = require('../db/dbConnect');
    // 글 삭제
   try {
    let imageData = {};
    if (fs.existsSync(imageDataPath)) {
        imageData = JSON.parse(fs.readFileSync(imageDataPath, 'utf8'));
    }

    let sql = `delete from board where idx = ?`;
    await dbConn.query(sql, [idx]);

    if (imageData[idx]) {
        let imagePath = path.join(__dirname, '../uploads', path.basename(imageData[idx]));
        if (fs.existsSync(imagePath)) fs.unlinkSync(imagePath);

        delete imageData[idx];
        fs.writeFileSync(imageDataPath, JSON.stringify(imageData, null, 4));
    }

    return res.render('del_res', {error:false});
} catch(err) {
    console.error('글 삭제 오류:', err);
    return res.render('del_res', {error:true});
}
});

module.exports = router;